const express = require('express');
const monthlyController = require('../controllers/monthlyController');
const activityController = require('../controllers/activityController');
const notificationController = require('../controllers/notificationController');
const dashboardController = require('../controllers/dashboardController');
const searchController = require('../controllers/searchController');
const aiController = require('../controllers/aiController');
const sessionController = require('../controllers/sessionController');
const { authenticate } = require('../middleware/auth');
const { requireSuperadmin } = require('../middleware/roles');
const { aiLimiter } = require('../middleware/rateLimit');

const monthlyRouter = express.Router();
monthlyRouter.use(authenticate);
monthlyRouter.get('/', monthlyController.getYearOverview);
monthlyRouter.get('/:year/:month', monthlyController.getMonthDetails);

const activityRouter = express.Router();
activityRouter.use(authenticate, requireSuperadmin);
activityRouter.get('/logs', activityController.getActivityLogs);
activityRouter.get('/logs/export', activityController.exportActivityLogsCsv);
activityRouter.get('/security', activityController.getSecurityOverview);
activityRouter.delete('/sessions/:id', activityController.forceRevokeSession);
activityRouter.get('/storage', activityController.getStorageOverview);

const notificationRouter = express.Router();
notificationRouter.use(authenticate);
notificationRouter.get('/', notificationController.getNotifications);
notificationRouter.patch('/read-all', notificationController.markAllRead);
notificationRouter.patch('/:id/read', notificationController.markAsRead);
notificationRouter.delete('/:id', notificationController.deleteNotification);

const dashboardRouter = express.Router();
dashboardRouter.use(authenticate);
dashboardRouter.get('/', dashboardController.getDashboard);

const searchRouter = express.Router();
searchRouter.use(authenticate);
searchRouter.get('/', searchController.globalSearch);

const aiRouter = express.Router();
aiRouter.use(authenticate);
aiRouter.get('/conversation', aiController.getConversation);
aiRouter.post('/chat', aiLimiter, aiController.sendMessage);
aiRouter.delete('/conversation', aiController.clearConversation);

const sessionRouter = express.Router();
sessionRouter.use(authenticate);
sessionRouter.get('/', sessionController.listMySessions);
sessionRouter.delete('/:id', sessionController.revokeSession);
sessionRouter.post('/revoke-all', sessionController.revokeAllSessions);

module.exports = {
  monthlyRouter,
  activityRouter,
  notificationRouter,
  dashboardRouter,
  searchRouter,
  aiRouter,
  sessionRouter,
};
