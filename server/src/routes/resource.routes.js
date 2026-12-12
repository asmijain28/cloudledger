const express = require('express');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const validateId = require('../middleware/validateId');
const { createResourceSchema, updateResourceSchema } = require('../validators/resource.validator');
const controller = require('../controllers/resource.controller');

const router = express.Router();

router.use(protect);

router.post('/', validate(createResourceSchema), controller.create);
router
  .route('/:id')
  .all(validateId)
  .get(controller.getOne)
  .put(validate(updateResourceSchema), controller.update)
  .delete(controller.remove);

module.exports = router;
