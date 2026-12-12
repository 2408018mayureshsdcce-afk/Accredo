const { NaacCriterion, NaacKeyIndicator, NaacMetric, ActivityLog } = require('../models');

// A sub-metric (e.g. 3.2.1(a)) must hang off a main metric of the same key indicator, one level deep.
const checkParentMetric = async (parentMetricId, keyIndicatorId, selfId) => {
  if (parentMetricId === null || parentMetricId === undefined || parentMetricId === '') return { value: null };
  const id = parseInt(parentMetricId, 10);
  if (selfId && id === Number(selfId)) return { error: 'A metric cannot be its own parent.' };
  const parent = await NaacMetric.findByPk(id);
  if (!parent) return { error: 'Parent metric not found.' };
  if (parent.parentMetricId) return { error: 'Sub-metrics cannot be nested more than one level deep.' };
  if (keyIndicatorId && parent.keyIndicatorId !== Number(keyIndicatorId)) {
    return { error: 'The parent metric must belong to the same Key Indicator.' };
  }
  return { value: parent.id };
};

// Fetch the full expandable hierarchy tree
const getFrameworkHierarchy = async (req, res, next) => {
  try {
    const criteria = await NaacCriterion.findAll({
      order: [['criterionNumber', 'ASC']],
      include: [
        {
          model: NaacKeyIndicator,
          as: 'keyIndicators',
          include: [
            {
              model: NaacMetric,
              as: 'metrics'
            }
          ]
        }
      ]
    });

    // Calculate aggregated stats
    let totalCriteriaWeightage = 0;
    let totalKeyIndicators = 0;
    let totalMetrics = 0;

    const formatted = criteria.map(crit => {
      const critWeight = Number(crit.weightage) || 0;
      totalCriteriaWeightage += critWeight;

      const kis = (crit.keyIndicators || []).map(ki => {
        totalKeyIndicators += 1;
        const metrics = ki.metrics || [];
        const main = metrics.filter(m => !m.parentMetricId);
        totalMetrics += main.length;
        return {
          ...ki.toJSON(),
          metricsCount: main.length,
          subMetricsCount: metrics.length - main.length
        };
      });

      return {
        ...crit.toJSON(),
        keyIndicators: kis,
        keyIndicatorsCount: kis.length
      };
    });

    return res.json({
      success: true,
      summary: {
        totalCriteria: criteria.length,
        totalKeyIndicators,
        totalMetrics,
        totalWeightage: totalCriteriaWeightage
      },
      criteria: formatted
    });
  } catch (error) {
    next(error);
  }
};

// Criteria CRUD
const getCriteria = async (req, res, next) => {
  try {
    const criteria = await NaacCriterion.findAll({
      order: [['criterionNumber', 'ASC']],
      include: [{ model: NaacKeyIndicator, as: 'keyIndicators', attributes: ['id', 'weightage'] }]
    });

    const result = criteria.map(c => ({
      ...c.toJSON(),
      keyIndicatorsCount: c.keyIndicators ? c.keyIndicators.length : 0
    }));

    return res.json({ success: true, criteria: result });
  } catch (error) {
    next(error);
  }
};

const createCriterion = async (req, res, next) => {
  try {
    const { criterionNumber, title, description, weightage } = req.body;

    if (!criterionNumber || !title) {
      return res.status(400).json({
        success: false,
        message: 'Criterion number (1-10) and title are required.'
      });
    }

    const num = parseInt(criterionNumber, 10);
    if (isNaN(num) || num < 1 || num > 10) {
      return res.status(400).json({
        success: false,
        message: 'Criterion number must be between 1 and 10.'
      });
    }

    const existing = await NaacCriterion.findOne({ where: { criterionNumber: num } });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Criterion ${num} already exists. Please edit the existing criterion or pick another number.`
      });
    }

    const criterion = await NaacCriterion.create({
      criterionNumber: num,
      title: title.trim(),
      description: description ? description.trim() : null,
      weightage: weightage !== undefined && weightage !== '' ? parseFloat(weightage) : 0
    });

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Create Criterion',
      module: 'NAAC Framework',
      details: `Created NAAC Criterion ${criterion.criterionNumber}: ${criterion.title} with weightage ${criterion.weightage}.`
    });

    return res.status(201).json({
      success: true,
      message: `Criterion ${criterion.criterionNumber} created successfully.`,
      criterion
    });
  } catch (error) {
    next(error);
  }
};

const updateCriterion = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { criterionNumber, title, description, weightage } = req.body;

    const criterion = await NaacCriterion.findByPk(id);
    if (!criterion) {
      return res.status(404).json({ success: false, message: 'Criterion not found.' });
    }

    if (criterionNumber && parseInt(criterionNumber, 10) !== criterion.criterionNumber) {
      const num = parseInt(criterionNumber, 10);
      const clash = await NaacCriterion.findOne({ where: { criterionNumber: num } });
      if (clash) {
        return res.status(409).json({ success: false, message: `Criterion ${num} already exists.` });
      }
      criterion.criterionNumber = num;
    }

    if (title) criterion.title = title.trim();
    if (description !== undefined) criterion.description = description ? description.trim() : null;
    if (weightage !== undefined) criterion.weightage = parseFloat(weightage) || 0;

    await criterion.save();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Update Criterion',
      module: 'NAAC Framework',
      details: `Updated Criterion ${criterion.criterionNumber}: ${criterion.title}.`
    });

    return res.json({
      success: true,
      message: `Criterion ${criterion.criterionNumber} updated successfully.`,
      criterion
    });
  } catch (error) {
    next(error);
  }
};

const deleteCriterion = async (req, res, next) => {
  try {
    const { id } = req.params;
    const criterion = await NaacCriterion.findByPk(id);
    if (!criterion) {
      return res.status(404).json({ success: false, message: 'Criterion not found.' });
    }

    const number = criterion.criterionNumber;
    const title = criterion.title;
    await criterion.destroy();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Delete Criterion',
      module: 'NAAC Framework',
      details: `Deleted Criterion ${number}: ${title} and associated indicators/metrics.`
    });

    return res.json({
      success: true,
      message: `Criterion ${number} deleted successfully.`
    });
  } catch (error) {
    next(error);
  }
};

// Key Indicators CRUD
const createKeyIndicator = async (req, res, next) => {
  try {
    const { criterionId, indicatorNumber, title, description, weightage } = req.body;

    if (!criterionId || !indicatorNumber || !title) {
      return res.status(400).json({
        success: false,
        message: 'Criterion ID, indicator number (e.g. 1.1), and title are required.'
      });
    }

    const criterion = await NaacCriterion.findByPk(criterionId);
    if (!criterion) {
      return res.status(404).json({ success: false, message: 'Associated criterion not found.' });
    }

    const ki = await NaacKeyIndicator.create({
      criterionId,
      indicatorNumber: indicatorNumber.trim(),
      title: title.trim(),
      description: description ? description.trim() : null,
      weightage: weightage !== undefined && weightage !== '' ? parseFloat(weightage) : 0
    });

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Create Key Indicator',
      module: 'NAAC Framework',
      details: `Added Key Indicator ${ki.indicatorNumber}: ${ki.title} under Criterion ${criterion.criterionNumber}.`
    });

    return res.status(201).json({
      success: true,
      message: `Key Indicator ${ki.indicatorNumber} created successfully.`,
      keyIndicator: ki
    });
  } catch (error) {
    next(error);
  }
};

const updateKeyIndicator = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { indicatorNumber, title, description, weightage, criterionId } = req.body;

    const ki = await NaacKeyIndicator.findByPk(id);
    if (!ki) {
      return res.status(404).json({ success: false, message: 'Key Indicator not found.' });
    }

    if (indicatorNumber) ki.indicatorNumber = indicatorNumber.trim();
    if (title) ki.title = title.trim();
    if (description !== undefined) ki.description = description ? description.trim() : null;
    if (weightage !== undefined) ki.weightage = parseFloat(weightage) || 0;
    if (criterionId) ki.criterionId = criterionId;

    await ki.save();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Update Key Indicator',
      module: 'NAAC Framework',
      details: `Updated Key Indicator ${ki.indicatorNumber}: ${ki.title}.`
    });

    return res.json({
      success: true,
      message: `Key Indicator ${ki.indicatorNumber} updated successfully.`,
      keyIndicator: ki
    });
  } catch (error) {
    next(error);
  }
};

const deleteKeyIndicator = async (req, res, next) => {
  try {
    const { id } = req.params;
    const ki = await NaacKeyIndicator.findByPk(id);
    if (!ki) {
      return res.status(404).json({ success: false, message: 'Key Indicator not found.' });
    }

    const indicatorNum = ki.indicatorNumber;
    await ki.destroy();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Delete Key Indicator',
      module: 'NAAC Framework',
      details: `Deleted Key Indicator ${indicatorNum}.`
    });

    return res.json({
      success: true,
      message: `Key Indicator ${indicatorNum} deleted successfully.`
    });
  } catch (error) {
    next(error);
  }
};

// Metrics CRUD
const createMetric = async (req, res, next) => {
  try {
    const { keyIndicatorId, metricNumber, name, description, metricType, weightage, benchmark, parentMetricId } = req.body;

    if (!keyIndicatorId || !metricNumber || !name) {
      return res.status(400).json({
        success: false,
        message: 'Key Indicator ID, metric number (e.g. 1.1.1), and metric name are required.'
      });
    }

    const ki = await NaacKeyIndicator.findByPk(keyIndicatorId);
    if (!ki) {
      return res.status(404).json({ success: false, message: 'Key Indicator not found.' });
    }

    const parent = await checkParentMetric(parentMetricId, keyIndicatorId);
    if (parent.error) return res.status(400).json({ success: false, message: parent.error });

    const metric = await NaacMetric.create({
      keyIndicatorId,
      parentMetricId: parent.value,
      metricNumber: metricNumber.trim(),
      name: name.trim(),
      description: description ? description.trim() : null,
      metricType: metricType || 'Qualitative (QlM)',
      weightage: weightage !== undefined && weightage !== '' ? parseFloat(weightage) : 0,
      benchmark: benchmark ? benchmark.trim() : null
    });

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Create NAAC Metric',
      module: 'NAAC Framework',
      details: `Added Metric ${metric.metricNumber}: ${metric.name} under KI ${ki.indicatorNumber}.`
    });

    return res.status(201).json({
      success: true,
      message: `Metric ${metric.metricNumber} created successfully.`,
      metric
    });
  } catch (error) {
    next(error);
  }
};

const updateMetric = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { metricNumber, name, description, metricType, weightage, benchmark, keyIndicatorId, parentMetricId } = req.body;

    const metric = await NaacMetric.findByPk(id);
    if (!metric) {
      return res.status(404).json({ success: false, message: 'Metric not found.' });
    }

    if (metricNumber) metric.metricNumber = metricNumber.trim();
    if (name) metric.name = name.trim();
    if (description !== undefined) metric.description = description ? description.trim() : null;
    if (metricType) metric.metricType = metricType;
    if (weightage !== undefined) metric.weightage = parseFloat(weightage) || 0;
    if (benchmark !== undefined) metric.benchmark = benchmark ? benchmark.trim() : null;
    if (keyIndicatorId) metric.keyIndicatorId = keyIndicatorId;
    if (parentMetricId !== undefined) {
      const parent = await checkParentMetric(parentMetricId, metric.keyIndicatorId, metric.id);
      if (parent.error) return res.status(400).json({ success: false, message: parent.error });
      if (parent.value && (await NaacMetric.count({ where: { parentMetricId: metric.id } })) > 0) {
        return res.status(400).json({ success: false, message: 'This metric has sub-metrics, so it cannot become a sub-metric itself.' });
      }
      metric.parentMetricId = parent.value;
    }

    await metric.save();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Update NAAC Metric',
      module: 'NAAC Framework',
      details: `Updated Metric ${metric.metricNumber}: ${metric.name}.`
    });

    return res.json({
      success: true,
      message: `Metric ${metric.metricNumber} updated successfully.`,
      metric
    });
  } catch (error) {
    next(error);
  }
};

const deleteMetric = async (req, res, next) => {
  try {
    const { id } = req.params;
    const metric = await NaacMetric.findByPk(id);
    if (!metric) {
      return res.status(404).json({ success: false, message: 'Metric not found.' });
    }

    const metricNum = metric.metricNumber;
    await NaacMetric.destroy({ where: { parentMetricId: metric.id } });
    await metric.destroy();

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Delete NAAC Metric',
      module: 'NAAC Framework',
      details: `Deleted Metric ${metricNum}.`
    });

    return res.json({
      success: true,
      message: `Metric ${metricNum} deleted successfully.`
    });
  } catch (error) {
    next(error);
  }
};

// Batch update weightages
const updateWeightages = async (req, res, next) => {
  try {
    const { type, items } = req.body; // type: 'criterion' | 'keyIndicator' | 'metric', items: [{ id, weightage }]

    if (!Array.isArray(items)) {
      return res.status(400).json({ success: false, message: 'Items array is required.' });
    }

    for (const item of items) {
      const weight = parseFloat(item.weightage) || 0;
      if (weight < 0) {
        return res.status(400).json({ success: false, message: 'Weightages cannot be negative.' });
      }

      if (type === 'criterion') {
        await NaacCriterion.update({ weightage: weight }, { where: { id: item.id } });
      } else if (type === 'keyIndicator') {
        await NaacKeyIndicator.update({ weightage: weight }, { where: { id: item.id } });
      } else if (type === 'metric') {
        await NaacMetric.update({ weightage: weight }, { where: { id: item.id } });
      }
    }

    await ActivityLog.create({
      userId: req.user?.id,
      action: 'Configure Weightage',
      module: 'NAAC Framework',
      details: `Updated weightages for ${items.length} ${type} records.`
    });

    return res.json({
      success: true,
      message: `Weightages updated successfully.`
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFrameworkHierarchy,
  getCriteria,
  createCriterion,
  updateCriterion,
  deleteCriterion,
  createKeyIndicator,
  updateKeyIndicator,
  deleteKeyIndicator,
  createMetric,
  updateMetric,
  deleteMetric,
  updateWeightages
};
