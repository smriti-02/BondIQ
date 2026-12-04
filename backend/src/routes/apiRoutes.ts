import { Router } from 'express';
import * as authCtrl from '../controllers/authController.js';
import * as ctrl from '../controllers/apiController.js';
import { authRateLimiter, requireAuth } from '../middleware/auth.js';

export const apiRouter = Router();

// Public health & authentication routes
apiRouter.get('/health', ctrl.healthCheck);
apiRouter.post('/auth/register', authRateLimiter, authCtrl.register);
apiRouter.post('/auth/login', authRateLimiter, authCtrl.login);
apiRouter.post('/auth/demo', authRateLimiter, authCtrl.loginDemo);
apiRouter.post('/auth/refresh', authCtrl.refresh);
apiRouter.post('/auth/logout', authCtrl.logout);

// Protected authenticated routes
apiRouter.get('/auth/me', requireAuth, authCtrl.me);
apiRouter.patch('/auth/preferences', requireAuth, authCtrl.updatePreferences);

// Bonds catalog
apiRouter.get('/bonds', requireAuth, ctrl.listBonds);
apiRouter.get('/bonds/:id', requireAuth, ctrl.getBond);
apiRouter.post('/bonds', requireAuth, ctrl.createBond);
apiRouter.delete('/bonds/:id', requireAuth, ctrl.deleteBond);

// Pricing & YTM
apiRouter.post('/pricing/calculate', requireAuth, ctrl.calculatePrice);
apiRouter.post('/pricing/ytm', requireAuth, ctrl.solveYtm);
apiRouter.post('/pricing/batch', requireAuth, ctrl.batchPrice);

// Sensitivity & Demand Elasticity
apiRouter.post('/sensitivity/analyze', requireAuth, ctrl.analyzeSensitivity);
apiRouter.post('/sensitivity/demand-elasticity', requireAuth, ctrl.computeDemandElasticity);

// Market Data (Synthetic / Uploaded)
apiRouter.get('/market-data/curves', requireAuth, ctrl.listCurves);
apiRouter.post('/market-data/curves', requireAuth, ctrl.createCurve);
apiRouter.delete('/market-data/curves/:id', requireAuth, ctrl.deleteCurve);

apiRouter.get('/market-data/observations', requireAuth, ctrl.listObservations);
apiRouter.post('/market-data/observations', requireAuth, ctrl.createObservation);
apiRouter.delete('/market-data/observations/:id', requireAuth, ctrl.deleteObservation);
apiRouter.post('/market-data/price-with-curve', requireAuth, ctrl.priceWithCurve);

// Calculation History & Dashboard Analytics
apiRouter.get('/history', requireAuth, ctrl.listHistory);
apiRouter.get('/history/:id', requireAuth, ctrl.getHistoryItem);
apiRouter.get('/analytics/dashboard', requireAuth, ctrl.getDashboard);
