const express = require('express');
const router = express.Router();

const documentController = require('../../controllers/document.controller');

router.get('/',                    documentController.scanDocuments);
router.post('/',                   documentController.createDocument);
router.post('/end',                documentController.streamEnd);
router.post('/archive',            documentController.streamArchive);
router.post('/discard',            documentController.discardMedia);
router.get('/fetch',               documentController.fetchDocuments);
router.get('/drafts',              documentController.fetchDrafts);
router.get('/mediasoup/:streamId', documentController.streamById);
router.get('/:id',                 documentController.getDocument);
router.put('/:id',                 documentController.updateDocument);
router.patch('/:id',               documentController.patchDocument);
router.delete('/:id',              documentController.deleteDocument);

module.exports = router;