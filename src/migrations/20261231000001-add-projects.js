'use strict';

const { DataTypes } = require('sequelize');

/**
 * Tach's Life — projects module (work / school / personal to-dos).
 *
 * projects        archived, never deleted
 * project_tasks   may exist without a project; `position` = order inside its board column
 *                 (user, project, status). Blocked = blocked_reason has text (not a status).
 * project_notes   belong to exactly one of a project or a task (CHECK); deleting a task
 *                 deletes its notes (CASCADE).
 *
 * Enum-like values are plain strings validated by the API DTOs.
 */
module.exports = {
  async up(queryInterface) {
    const timestamps = {
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    };
    const userFk = {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'CASCADE',
    };

    await queryInterface.createTable('projects', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      user_id: userFk,
      name: { type: DataTypes.TEXT, allowNull: false },
      area: { type: DataTypes.STRING(20), allowNull: false },
      goal: { type: DataTypes.TEXT, allowNull: true },
      due_date: { type: DataTypes.DATEONLY, allowNull: true },
      is_archived: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      ...timestamps,
    });
    await queryInterface.addIndex('projects', ['user_id', 'is_archived']);

    await queryInterface.createTable('project_tasks', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      user_id: userFk,
      project_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      area: { type: DataTypes.STRING(20), allowNull: false },
      title: { type: DataTypes.TEXT, allowNull: false },
      type: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'task' },
      status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'pending' },
      position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      priority: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'normal' },
      next_step: { type: DataTypes.TEXT, allowNull: true },
      description: { type: DataTypes.TEXT, allowNull: true },
      planned_date: { type: DataTypes.DATEONLY, allowNull: true },
      due_date: { type: DataTypes.DATEONLY, allowNull: true },
      blocked_reason: { type: DataTypes.TEXT, allowNull: true },
      checklist: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
      links: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
      completed_at: { type: DataTypes.DATE, allowNull: true },
      ...timestamps,
    });
    await queryInterface.addIndex('project_tasks', ['user_id', 'status']);
    await queryInterface.addIndex('project_tasks', ['user_id', 'project_id', 'status', 'position']);

    await queryInterface.createTable('project_notes', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      user_id: userFk,
      project_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      task_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'project_tasks', key: 'id' },
        onDelete: 'CASCADE',
      },
      type: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'note' },
      title: { type: DataTypes.TEXT, allowNull: false },
      body: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      is_pinned: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      ...timestamps,
    });
    await queryInterface.addIndex('project_notes', ['project_id']);
    await queryInterface.addIndex('project_notes', ['task_id']);
    await queryInterface.sequelize.query(`
      ALTER TABLE project_notes ADD CONSTRAINT project_notes_exactly_one_parent
      CHECK ((project_id IS NULL) <> (task_id IS NULL))
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('project_notes');
    await queryInterface.dropTable('project_tasks');
    await queryInterface.dropTable('projects');
  },
};
