const { parse } = require('csv-parse/sync');
const Project = require('../models/Project');
const Resource = require('../models/Resource');
const ApiError = require('../utils/ApiError');
const { createResourceSchema } = require('../validators/resource.validator');

const MAX_ROWS = 1000;

/**
 * Column names we understand. Our own simple format plus common columns from the
 * FOCUS billing standard (FinOps Open Cost and Usage Specification), so a trimmed
 * FOCUS export can be imported too. Keys are lower-cased with spaces/underscores removed.
 */
const COLUMN_ALIASES = {
  name: 'name',
  resourcename: 'name',
  resourceid: 'resourceId',
  provider: 'provider',
  providername: 'provider',
  type: 'type',
  servicecategory: 'type',
  region: 'region',
  regionname: 'region',
  regionid: 'region',
  monthlycost: 'monthlyCost',
  cost: 'monthlyCost',
  billedcost: 'monthlyCost',
  status: 'status',
  tags: 'tags',
  project: 'project',
  projectname: 'project',
  lastactiveat: 'lastActiveAt',
};

const PROVIDER_ALIASES = {
  aws: 'AWS',
  amazon: 'AWS',
  'amazon web services': 'AWS',
  azure: 'AZURE',
  microsoft: 'AZURE',
  'microsoft azure': 'AZURE',
  gcp: 'GCP',
  google: 'GCP',
  'google cloud': 'GCP',
};

const TYPE_ALIASES = {
  vm: 'VM',
  compute: 'VM',
  storage: 'STORAGE',
  database: 'DATABASE',
  databases: 'DATABASE',
  network: 'NETWORK',
  networking: 'NETWORK',
};

const normaliseHeader = (h) => COLUMN_ALIASES[h.toLowerCase().replace(/[\s_-]/g, '')] || null;

/** Turns one parsed CSV row into the shape createResourceSchema expects. */
function mapRow(row) {
  const provider = row.provider
    ? PROVIDER_ALIASES[row.provider.trim().toLowerCase()] || row.provider
    : undefined;
  const type = row.type ? TYPE_ALIASES[row.type.trim().toLowerCase()] || 'OTHER' : undefined;
  return {
    name: row.name || row.resourceId,
    provider,
    type,
    region: row.region || undefined,
    monthlyCost: row.monthlyCost === '' ? undefined : row.monthlyCost,
    status: row.status || undefined,
    tags: row.tags ? row.tags.replace(/[;|]/g, ',') : undefined,
    lastActiveAt: row.lastActiveAt || undefined,
  };
}

/**
 * Imports resources from a CSV buffer.
 * Each row is validated on its own: valid rows are inserted, invalid rows are reported
 * with their line number, so one bad row does not block the whole file.
 *
 * Which project a row goes into: the row's "project" column (a project name), otherwise
 * the defaultProjectId sent with the upload.
 */
async function importResourcesFromCsv(userId, buffer, defaultProjectId) {
  let records;
  try {
    records = parse(buffer, {
      columns: (headers) => headers.map(normaliseHeader), // unknown columns become null and are skipped
      skip_empty_lines: true,
      trim: true,
      bom: true,
    });
  } catch (err) {
    throw new ApiError(400, `Could not read CSV: ${err.message}`);
  }

  if (records.length === 0) throw new ApiError(400, 'The CSV file has no data rows');
  if (records.length > MAX_ROWS) throw new ApiError(400, `Too many rows (max ${MAX_ROWS})`);

  // Load the user's projects once, so each row can be matched by name without extra queries.
  const projects = await Project.find({ owner: userId }).select('name');
  const byName = new Map(projects.map((p) => [p.name.toLowerCase(), p._id]));
  const ownsDefault = defaultProjectId && projects.some((p) => String(p._id) === String(defaultProjectId));
  if (defaultProjectId && !ownsDefault) throw new ApiError(404, 'Project not found');

  const valid = [];
  const failed = [];

  records.forEach((row, index) => {
    const line = index + 2; // line 1 is the header
    const projectId = row.project ? byName.get(row.project.toLowerCase()) : defaultProjectId;
    if (!projectId) {
      failed.push({
        line,
        errors: [row.project ? `Unknown project "${row.project}"` : 'No project given for this row'],
      });
      return;
    }

    const result = createResourceSchema.safeParse({ ...mapRow(row), project: String(projectId) });
    if (!result.success) {
      failed.push({ line, errors: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
      return;
    }
    valid.push({ ...result.data, owner: userId });
  });

  if (valid.length > 0) {
    await Resource.insertMany(valid); // one database round trip for all valid rows
  }

  return { totalRows: records.length, imported: valid.length, failedCount: failed.length, failed };
}

module.exports = { importResourcesFromCsv, mapRow, normaliseHeader };
