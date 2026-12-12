const express = require('express');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const validateId = require('../middleware/validateId');
const upload = require('../middleware/upload');
const {
  createResourceSchema,
  updateResourceSchema,
  listResourcesQuerySchema,
} = require('../validators/resource.validator');
const controller = require('../controllers/resource.controller');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(validate(listResourcesQuerySchema, 'query'), controller.list)
  .post(validate(createResourceSchema), controller.create);

// Must come before '/:id' routes. upload.single('file') reads one file from the "file" form field.
router.post('/import', upload.single('file'), controller.importCsv);
router
  .route('/:id')
  .all(validateId)
  .get(controller.getOne)
  .put(validate(updateResourceSchema), controller.update)
  .delete(controller.remove);

module.exports = router;
