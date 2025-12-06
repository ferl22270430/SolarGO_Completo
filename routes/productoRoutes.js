const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/productoController');
const multer = require('multer');

// Image upload handled in controller (expects multer middleware already configured in index.js)
router.get('/', ctrl.list);
router.get('/:id', ctrl.getById);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);
router.post('/:id/images', ctrl.uploadImage);
router.get('/:id/images', ctrl.listImages);

module.exports = router;
