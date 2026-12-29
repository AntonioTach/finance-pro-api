'use strict';

const { DataTypes } = require('sequelize');

/**
 * Tach's Life — habits module (ported from the Rust/Axum project).
 *
 * habits       one row per habit ("Atomic Habits" plan: minimum version, anchor, if→then…)
 * habit_logs   one row per habit and LOCAL day (DATEONLY), unique (habit_id, date)
 * habit_tips   global tips (no user), seeded below
 * habit_notes  free notes per habit
 */
const CATEGORIES = ['lectura', 'ejercicio', 'mindfulness', 'trabajo', 'salud', 'otro'];
const LAWS = ['obvious', 'attractive', 'easy', 'satisfying'];

const TIPS = [
  ['a0000000-0000-4000-8000-000000000001', 'obvious', 'lectura', 'Deja el libro abierto sobre la almohada antes de salir: la próxima vez que lo veas, será la señal para leer.'],
  ['a0000000-0000-4000-8000-000000000002', 'obvious', 'ejercicio', 'Deja la ropa de entrenar lista y a la vista la noche anterior, para que sea lo primero que veas al despertar.'],
  ['a0000000-0000-4000-8000-000000000003', 'obvious', 'trabajo', 'Aparta en tu calendario un horario fijo para tu tarea más importante, siempre a la misma hora.'],
  ['a0000000-0000-4000-8000-000000000004', 'obvious', null, 'Elige un lugar fijo para el hábito: el mismo lugar todos los días entrena a tu cerebro a asociarlo con la acción.'],
  ['a0000000-0000-4000-8000-000000000005', 'attractive', 'mindfulness', 'Combina la meditación con algo que ya disfrutas, como tu café de la mañana, para que ambos momentos se refuercen.'],
  ['a0000000-0000-4000-8000-000000000006', 'attractive', 'salud', 'Júntate con alguien que ya tenga el hábito que quieres construir: la compañía hace que la acción se sienta menos pesada.'],
  ['a0000000-0000-4000-8000-000000000007', 'attractive', 'ejercicio', 'Guarda tu playlist favorita solo para cuando entrenas, así tu cerebro asocia el ejercicio con algo placentero.'],
  ['a0000000-0000-4000-8000-000000000008', 'attractive', null, "Piensa el hábito en términos de identidad: en vez de 'quiero leer más', piensa 'soy alguien que lee todos los días'."],
  ['a0000000-0000-4000-8000-000000000009', 'easy', 'lectura', 'Si te cuesta arrancar, empieza con una sola página. El objetivo es aparecer, no leer un capítulo entero.'],
  ['a0000000-0000-4000-8000-00000000000a', 'easy', 'ejercicio', 'Si no tienes tiempo para el entrenamiento completo, haz la versión mínima: 5 minutos también cuentan.'],
  ['a0000000-0000-4000-8000-00000000000b', 'easy', 'trabajo', 'Reduce el hábito a los primeros dos minutos: abrir el documento y escribir una sola línea ya es empezar.'],
  ['a0000000-0000-4000-8000-00000000000c', 'easy', 'mindfulness', 'Un solo minuto de respiración consciente cuenta como día cumplido. La constancia importa más que la duración.'],
  ['a0000000-0000-4000-8000-00000000000d', 'easy', 'salud', 'Deja el vaso de agua ya servido en tu escritorio: tomarlo no requiere ningún esfuerzo extra.'],
  ['a0000000-0000-4000-8000-00000000000e', 'easy', 'otro', 'Prepara todo lo necesario para el hábito la noche anterior, así en la mañana no hay ninguna decisión que tomar.'],
  ['a0000000-0000-4000-8000-00000000000f', 'easy', null, 'Cuando falles un día, no te saltes dos seguidos. Una vez es un accidente; dos es un nuevo patrón.'],
  ['a0000000-0000-4000-8000-000000000010', 'satisfying', 'ejercicio', 'Después de entrenar, toma un minuto para notar cómo te sientes comparado con antes: esa sensación es la recompensa inmediata.'],
  ['a0000000-0000-4000-8000-000000000011', 'satisfying', 'trabajo', 'Marca cada día cumplido en un calendario o en la app: ver crecer la cadena ya es gratificante.'],
  ['a0000000-0000-4000-8000-000000000012', 'satisfying', null, 'Date un pequeño gusto inmediato después de cumplir el hábito, algo que disfrutes y que no sabotee tu progreso.'],
];

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable('habits', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      user_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: DataTypes.TEXT, allowNull: false },
      purpose: { type: DataTypes.TEXT, allowNull: false },
      minimum_version: { type: DataTypes.TEXT, allowNull: false },
      goal_description: { type: DataTypes.TEXT, allowNull: true },
      goal_target_date: { type: DataTypes.DATEONLY, allowNull: true },
      anchor_habit: { type: DataTypes.TEXT, allowNull: true },
      reminder_time: { type: DataTypes.STRING(5), allowNull: true },
      reminder_context: { type: DataTypes.TEXT, allowNull: true },
      if_obstacle: { type: DataTypes.TEXT, allowNull: true },
      then_solution: { type: DataTypes.TEXT, allowNull: true },
      unit: { type: DataTypes.TEXT, allowNull: true },
      paired_reward: { type: DataTypes.TEXT, allowNull: true },
      complexity: { type: DataTypes.ENUM('simple', 'moderate', 'complex'), allowNull: false },
      category: { type: DataTypes.ENUM(...CATEGORIES), allowNull: true },
      start_date: { type: DataTypes.DATEONLY, allowNull: false },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('habits', ['user_id']);

    await queryInterface.createTable('habit_logs', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      habit_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'habits', key: 'id' },
        onDelete: 'CASCADE',
      },
      date: { type: DataTypes.DATEONLY, allowNull: false },
      completed: { type: DataTypes.BOOLEAN, allowNull: false },
      quantity: { type: DataTypes.INTEGER, allowNull: true },
      used_minimum: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      is_grace_day: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addConstraint('habit_logs', {
      fields: ['habit_id', 'date'],
      type: 'unique',
      name: 'habit_logs_habit_id_date_unique',
    });

    await queryInterface.createTable('habit_tips', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      text: { type: DataTypes.TEXT, allowNull: false },
      law: { type: DataTypes.ENUM(...LAWS), allowNull: true },
      category: { type: DataTypes.ENUM(...CATEGORIES), allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });

    await queryInterface.createTable('habit_notes', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      habit_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'habits', key: 'id' },
        onDelete: 'CASCADE',
      },
      text: { type: DataTypes.TEXT, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('habit_notes', ['habit_id']);

    const now = new Date();
    await queryInterface.bulkInsert(
      'habit_tips',
      TIPS.map(([id, law, category, text]) => ({ id, law, category, text, created_at: now, updated_at: now })),
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('habit_notes');
    await queryInterface.dropTable('habit_tips');
    await queryInterface.dropTable('habit_logs');
    await queryInterface.dropTable('habits');
    for (const type of [
      'enum_habits_complexity',
      'enum_habits_category',
      'enum_habit_tips_law',
      'enum_habit_tips_category',
    ]) {
      await queryInterface.sequelize.query(`DROP TYPE IF EXISTS "${type}"`);
    }
  },
};
