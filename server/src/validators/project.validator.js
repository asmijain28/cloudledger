const { z } = require('zod');

const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  description: z.string().trim().max(300).optional().default(''),
  monthlyBudget: z.coerce
    .number({ invalid_type_error: 'Budget must be a number' })
    .min(0, 'Budget cannot be negative'),
});

// For updates every field is optional, but at least one must be sent.
const updateProjectSchema = createProjectSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, { message: 'Send at least one field to update' });

module.exports = { createProjectSchema, updateProjectSchema };
