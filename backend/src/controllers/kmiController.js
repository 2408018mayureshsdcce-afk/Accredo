const fs = require('fs');
const h = require('./_wrap');
const kmi = require('../services/kmiService');

exports.meta = h(async (req, res) => res.json({ success: true, ...(await kmi.getMeta(req.user)) }));
exports.mine = h(async (req, res) => res.json({ success: true, ...(await kmi.listMine(req.user, req.query)) }));
exports.getOne = h(async (req, res) => res.json({ success: true, submission: await kmi.getOne(req.user, req.params.id) }));
exports.create = h(async (req, res) =>
  res.status(201).json({ success: true, message: 'KMI data submitted to the IQAC Sub-Incharge.', submission: await kmi.create(req.user, req.body || {}) }));
exports.resubmit = h(async (req, res) =>
  res.json({ success: true, message: 'Corrected KMI data resubmitted for verification.', submission: await kmi.resubmit(req.user, req.params.id, req.body || {}) }));

// Evidence sits behind the JWT, so it is streamed through the API (never a public static path).
exports.evidence = h(async (req, res) => {
  const { evidence, fullPath } = await kmi.evidenceForDownload(req.user, req.params.id);
  const inline = req.query.inline === '1' && (evidence.mimeType.startsWith('image/') || evidence.mimeType === 'application/pdf');
  res.setHeader('Content-Type', evidence.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(evidence.fileName)}`);
  fs.createReadStream(fullPath).pipe(res);
});
