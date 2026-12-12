const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ActivityDocument = sequelize.define('ActivityDocument', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  activityId: { type: DataTypes.INTEGER, allowNull: false },
  docType: { type: DataTypes.STRING, allowNull: false }, // see DOCUMENT_TYPES
  fileName: { type: DataTypes.STRING, allowNull: false },
  mimeType: { type: DataTypes.STRING, allowNull: false },
  sizeBytes: { type: DataTypes.INTEGER, allowNull: false },
  storagePath: { type: DataTypes.STRING, allowNull: false }, // relative to the uploads root
  uploadedById: { type: DataTypes.INTEGER, allowNull: true }
}, {
  timestamps: true,
  tableName: 'activity_documents',
  indexes: [{ fields: ['activityId'] }]
});

module.exports = ActivityDocument;
