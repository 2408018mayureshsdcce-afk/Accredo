const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// A real uploaded evidence file attached to a KMI submission (stored on disk, like activity documents).
const KmiEvidence = sequelize.define('KmiEvidence', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  kmiSubmissionId: { type: DataTypes.INTEGER, allowNull: false },
  fileName: { type: DataTypes.STRING, allowNull: false },
  mimeType: { type: DataTypes.STRING, allowNull: false },
  sizeBytes: { type: DataTypes.INTEGER, allowNull: false },
  storagePath: { type: DataTypes.STRING, allowNull: false },
  uploadedById: { type: DataTypes.INTEGER, allowNull: true }
}, {
  timestamps: true,
  updatedAt: false,
  tableName: 'kmi_evidence',
  indexes: [{ fields: ['kmiSubmissionId'] }]
});

module.exports = KmiEvidence;
