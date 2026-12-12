const express = require('express');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const validateId = require('../middleware/validateId');
const { createProjectSchema, updateProjectSchema } = require('../validators/project.validator');
const controller = require('../controllers/project.controller');

const router = express.Router();

router.use(protect); // every project route requires login

router.route('/').get(controller.list).post(validate(createProjectSchema), controller.create);
router
  .route('/:id')
  .all(validateId)
  .get(controller.getOne)
  .put(validate(updateProjectSchema), controller.update)
  .delete(controller.remove);

module.exports = router;
