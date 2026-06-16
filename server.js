import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import authRoutes from './routes/authRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import githubRoutes from './routes/githubRoutes.js';

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes mapping
app.use('/api/auth', authRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/github', githubRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'OK', message: 'AI Code Reviewer API is running smoothly' });
});

// Global Error Handler middleware
app.use((err, req, res, next) => {
    console.error('Unhandled Error:', err.stack);
    res.status(500).json({ 
        message: err.message || 'An unexpected server error occurred.' 
    });
});

// Connect Database & Start Server
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai-code-reviewer';

console.log('[*] Connecting to MongoDB database...');
mongoose.connect(MONGODB_URI)
    .then(() => {
        console.log('[+] MongoDB Database connected successfully.');
        app.listen(PORT, () => {
            console.log(`[+] Server running in production/dev mode on port ${PORT}`);
        });
    })
    .catch(err => {
        console.error('[!] Database connection failure:', err.message);
        process.exit(1);
    });
