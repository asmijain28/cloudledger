const { z } = require('zod');
const { objectId } = require('./common');
const { PROVIDERS, RESOURCE_TYPES, STATUSES } = require('../models/Resource');

// Accept "aws", "Aws" etc. and store them in upper case.
const upperEnum = (values) => z.string().trim().toUpperCase().pipe(z.enum(values));

// Tags may arrive as an array or as a comma-separated string ("prod, backend").
const tags = z
  .union([z.array(z.string()), z.string()])
  .transform((v) => (Array.isArray(v) ? v : v.split(',')))
  .transform((arr) => [...new Set(arr.map((t) => t.trim().toLowerCase()).filter(Boolean))])
  .pipe(z.array(z.string().max(30)).max(10, 'At most 10 tags'));

const resourceFields = {
  name: z.string().trim().min(1, 'Name is required').max(100),
  provider: upperEnum(PROVIDERS),
  type: upperEnum(RESOURCE_TYPES),
  region: z.string().trim().max(40).optional(),
  monthlyCost: z.coerce
    .number({ invalid_type_error: 'Cost must be a number' })
    .min(0, 'Cost cannot be negative'),
  status: upperEnum(STATUSES).optional(),
  tags: tags.optional(),
  lastActiveAt: z.coerce.date({ invalid_type_error: 'Invalid date' }).optional(),
  project: objectId,
};

const createResourceSchema = z.object(resourceFields);

const updateResourceSchema = z
  .object(resourceFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, { message: 'Send at least one field to update' });

// Query string for GET /api/resources. Values arrive as strings, so numbers are coerced.
const listResourcesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(50).optional(),
  provider: upperEnum(PROVIDERS).optional(),
  type: upperEnum(RESOURCE_TYPES).optional(),
  status: upperEnum(STATUSES).optional(),
  project: objectId.optional(),
  sortBy: z.enum(['name', 'monthlyCost', 'createdAt', 'lastActiveAt']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

module.exports = { createResourceSchema, updateResourceSchema, listResourcesQuerySchema, tags };
