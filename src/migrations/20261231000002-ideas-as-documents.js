'use strict';

const { DataTypes } = require('sequelize');

/**
 * Tach's Life — "Ideas" become free Markdown documents instead of tasks in status `idea`.
 *
 * project_ideas   one general document per user (project_id NULL) and one per project.
 *
 * Existing `idea` tasks are converted: each becomes a bullet ("- title", with its
 * description and notes indented below) in the document of its project, or in the
 * general one when it had no project. Then those tasks are deleted (their notes
 * go with them by CASCADE, already copied into the document).
 *
 * `down` only drops the table: the converted tasks are not recreated.
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable('project_ideas', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      user_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      project_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      body: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    // One general document per user, one per project (NULLs aren't equal in a plain unique).
    await queryInterface.sequelize.query(
      'CREATE UNIQUE INDEX project_ideas_general_unique ON project_ideas (user_id) WHERE project_id IS NULL',
    );
    await queryInterface.sequelize.query(
      'CREATE UNIQUE INDEX project_ideas_project_unique ON project_ideas (user_id, project_id) WHERE project_id IS NOT NULL',
    );

    await queryInterface.sequelize.query(`
      WITH idea_notes AS (
        SELECT n.task_id,
               string_agg(
                 E'\\n  - ' || n.title ||
                 CASE WHEN n.body <> '' THEN E'\\n    ' || replace(n.body, E'\\n', E'\\n    ') ELSE '' END,
                 '' ORDER BY n.created_at
               ) AS text
        FROM project_notes n
        JOIN project_tasks t ON t.id = n.task_id AND t.status = 'idea'
        GROUP BY n.task_id
      ),
      bullets AS (
        SELECT t.user_id, t.project_id,
               string_agg(
                 '- ' || t.title ||
                 CASE WHEN coalesce(t.description, '') <> ''
                      THEN E'\\n  ' || replace(t.description, E'\\n', E'\\n  ') ELSE '' END ||
                 coalesce(idea_notes.text, ''),
                 E'\\n' ORDER BY t.position, t.created_at
               ) AS body
        FROM project_tasks t
        LEFT JOIN idea_notes ON idea_notes.task_id = t.id
        WHERE t.status = 'idea'
        GROUP BY t.user_id, t.project_id
      )
      INSERT INTO project_ideas (id, user_id, project_id, body, created_at, updated_at)
      SELECT gen_random_uuid(), user_id, project_id, body, now(), now() FROM bullets
    `);
    await queryInterface.sequelize.query(`DELETE FROM project_tasks WHERE status = 'idea'`);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('project_ideas');
  },
};
