const mongoose = require('mongoose');
const Project = require('../models/Project');
const Resource = require('../models/Resource');

const WARNING_THRESHOLD = 80; // % of budget at which a project gets a warning
const IDLE_AFTER_DAYS = 30; // a resource not active for this many days counts as idle

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Pure function: works out how much of a budget has been used.
 * OK below 80%, WARNING from 80%, OVER_BUDGET from 100%.
 */
function budgetStatus(spent, budget) {
  if (budget <= 0) {
    return { usagePercent: null, status: spent > 0 ? 'OVER_BUDGET' : 'OK' };
  }
  const usagePercent = round2((spent / budget) * 100);
  let status = 'OK';
  if (usagePercent >= 100) status = 'OVER_BUDGET';
  else if (usagePercent >= WARNING_THRESHOLD) status = 'WARNING';
  return { usagePercent, status };
}

/**
 * Pure function: decides whether a resource looks idle and says why.
 * - STOPPED but still costing money (e.g. disks or reserved IPs are still billed), or
 * - not active for more than IDLE_AFTER_DAYS days.
 * Returns the reason, or null when the resource is not idle.
 */
function idleReason(resource, now = new Date()) {
  if (resource.status === 'STOPPED' && resource.monthlyCost > 0) {
    return 'Stopped but still billed';
  }
  const cutoff = new Date(now.getTime() - IDLE_AFTER_DAYS * 24 * 60 * 60 * 1000);
  if (resource.lastActiveAt && new Date(resource.lastActiveAt) < cutoff) {
    return `No activity for more than ${IDLE_AFTER_DAYS} days`;
  }
  return null;
}

/** Total monthly cost per project for one user: { projectId: total }. */
async function spendByProject(userId) {
  const rows = await Resource.aggregate([
    { $match: { owner: new mongoose.Types.ObjectId(String(userId)) } },
    { $group: { _id: '$project', total: { $sum: '$monthlyCost' }, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), { total: round2(r.total), count: r.count }]));
}

/** Adds spent, resourceCount, usagePercent and status to each project. */
async function withBudgetInfo(userId, projects) {
  const spend = await spendByProject(userId);
  return projects.map((p) => {
    const { total = 0, count = 0 } = spend.get(String(p._id)) || {};
    return { ...p.toJSON(), spent: total, resourceCount: count, ...budgetStatus(total, p.monthlyBudget) };
  });
}

/** Everything the dashboard needs, in one call. */
async function getSummary(userId) {
  // aggregate() does NOT cast types like find() does, so the id must be a real ObjectId.
  const owner = new mongoose.Types.ObjectId(String(userId));

  // $facet runs several sub-pipelines over the same matched documents in one database round trip.
  const [facets] = await Resource.aggregate([
    { $match: { owner } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              totalMonthlyCost: { $sum: '$monthlyCost' },
              resourceCount: { $sum: 1 },
              runningCount: { $sum: { $cond: [{ $eq: ['$status', 'RUNNING'] }, 1, 0] } },
            },
          },
        ],
        byProvider: [
          { $group: { _id: '$provider', total: { $sum: '$monthlyCost' }, count: { $sum: 1 } } },
          { $sort: { total: -1 } },
        ],
        byType: [
          { $group: { _id: '$type', total: { $sum: '$monthlyCost' }, count: { $sum: 1 } } },
          { $sort: { total: -1 } },
        ],
      },
    },
  ]);

  const totals = facets.totals[0] || { totalMonthlyCost: 0, resourceCount: 0, runningCount: 0 };
  const shape = (rows) => rows.map((r) => ({ name: r._id, total: round2(r.total), count: r.count }));

  const projects = await withBudgetInfo(userId, await Project.find({ owner }).sort({ name: 1 }));
  const totalBudget = projects.reduce((sum, p) => sum + p.monthlyBudget, 0);

  const alerts = projects
    .filter((p) => p.status !== 'OK')
    .map((p) => ({
      projectId: p._id,
      projectName: p.name,
      status: p.status,
      usagePercent: p.usagePercent,
      message:
        p.status === 'OVER_BUDGET'
          ? `${p.name} is over budget (${p.spent} of ${p.monthlyBudget})`
          : `${p.name} has used ${p.usagePercent}% of its budget`,
    }));

  // Only fetch candidates that could be idle, then let idleReason() decide.
  const cutoff = new Date(Date.now() - IDLE_AFTER_DAYS * 24 * 60 * 60 * 1000);
  const candidates = await Resource.find({
    owner,
    $or: [{ status: 'STOPPED', monthlyCost: { $gt: 0 } }, { lastActiveAt: { $lt: cutoff } }],
  })
    .populate('project', 'name')
    .sort({ monthlyCost: -1 })
    .lean();
  const idleResources = candidates
    .map((r) => ({ ...r, idleReason: idleReason(r) }))
    .filter((r) => r.idleReason);
  const potentialSavings = round2(idleResources.reduce((sum, r) => sum + r.monthlyCost, 0));

  return {
    totalMonthlyCost: round2(totals.totalMonthlyCost),
    totalBudget: round2(totalBudget),
    resourceCount: totals.resourceCount,
    runningCount: totals.runningCount,
    projectCount: projects.length,
    byProvider: shape(facets.byProvider),
    byType: shape(facets.byType),
    byProject: projects.map((p) => ({
      id: p._id,
      name: p.name,
      spent: p.spent,
      budget: p.monthlyBudget,
      usagePercent: p.usagePercent,
      status: p.status,
    })),
    alerts,
    idleResources,
    potentialSavings,
  };
}

module.exports = { budgetStatus, idleReason, withBudgetInfo, getSummary, WARNING_THRESHOLD, IDLE_AFTER_DAYS };
