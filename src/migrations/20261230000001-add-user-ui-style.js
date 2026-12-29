'use strict';

const { DataTypes } = require('sequelize');

/**
 * UI style (shape/effects) chosen by the user, independent from `theme` (colors).
 * 'luminoso' = the original look; 'minimal' = flat.
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.addColumn('users', 'ui_style', {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'luminoso',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('users', 'ui_style');
  },
};
