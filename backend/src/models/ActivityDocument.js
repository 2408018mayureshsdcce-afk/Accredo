const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ActivityDocument = sequelize.define('ActivityDocument', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  activityId: { type: DataTypes.INTEGER, allowNull: false },
  docType: { type: DataTypes.STRING, allowNull: false }, // Category (see DOCUMENT_TYPES)
  category: { type: DataTypes.STRING, allowNull: false, defaultValue: 'Activity Document' },
  fileName: { type: DataTypes.STRING, allowNull: false },
  mimeType: { type: DataTypes.STRING, allowNull: false },
  sizeBytes: { type: DataTypes.INTEGER, allowNull: false },
  // Cloudinary fields
  secureUrl: { type: DataTypes.TEXT, allowNull: true },
  publicId: { type: DataTypes.STRING, allowNull: true },
  resourceType: { type: DataTypes.STRING, allowNull: false, defaultValue: 'raw' }, // 'image' | 'raw'
  deliveryType: { type: DataTypes.STRING, allowNull: false, defaultValue: 'authenticated' }, // 'authenticated' | 'upload'
  isConfidential: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  // Uploader & audit metadata
  uploadedById: { type: DataTypes.INTEGER, allowNull: true },
  uploaderRole: { type: DataTypes.STRING, allowNull: false, defaultValue: 'Faculty' },
  uploadedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  // Legacy local disk path (kept nullable solely for one-time migration from older installs)
  storagePath: { type: DataTypes.STRING, allowNull: true }
}, {
  timestamps: true,
  tableName: 'activity_documents',
  indexes: [
    { fields: ['activityId'] },
    { fields: ['publicId'] },
    { fields: ['uploadedById'] },
    { fields: ['category'] }
  ]
});

module.exports = ActivityDocument;
