import express from 'express';
import { config } from './config/env.js';
import { orderRouter } from './routes/orderPipeline.js';

export const app = express();

app.use(express.json());

// Health Check
app.get('/health', (_req, res) => {
  res.json({
    service: 'OmniLoop Core Operating Engine',
    version: '1.0.0',
    status: 'HEALTHY',
    mode: config.NODE_ENV,
    timestamp: new Date().toISOString()
  });
});

// Mount Order Pipeline API
app.use('/api', orderRouter);

if (process.env.NODE_ENV !== 'test') {
  app.listen(config.PORT, () => {
    console.log(`🚀 [OmniLoop Engine] Live & listening on http://localhost:${config.PORT}`);
    console.log(`📦 Autonomous Supply Chain & Verification Pipeline initialized.`);
  });
}
