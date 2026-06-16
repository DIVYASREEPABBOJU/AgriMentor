import Review from '../models/Review.js';
import { analyzeCodeWithGemini } from '../services/geminiService.js';
import PDFDocument from 'pdfkit';

// @desc    Submit code for AI review
// @route   POST /api/reviews
// @access  Private
export const createReview = async (req, res) => {
    const { title, code, language } = req.body;

    if (!code) {
        return res.status(400).json({ message: 'Code content is required for review' });
    }

    try {
        // Run AI analysis service
        const reviewResult = await analyzeCodeWithGemini(code, language || 'javascript');

        // Save review to database
        const review = await Review.create({
            userId: req.user.id,
            title: title || 'Untitled Code Review',
            code,
            language: language || 'javascript',
            reviewResult
        });

        res.status(201).json(review);
    } catch (error) {
        console.error('Review Processing Error:', error);
        res.status(500).json({ message: error.message || 'Error executing AI code review' });
    }
};

// @desc    Get all reviews of current user
// @route   GET /api/reviews
// @access  Private
export const getHistory = async (req, res) => {
    try {
        const reviews = await Review.find({ userId: req.user.id })
            .select('-code') // Exclude raw code to reduce payload size for list
            .sort({ createdAt: -1 });
        res.json(reviews);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get detailed review by ID
// @route   GET /api/reviews/:id
// @access  Private
export const getReviewById = async (req, res) => {
    try {
        const review = await Review.findById(req.params.id);
        if (!review) {
            return res.status(404).json({ message: 'Review not found' });
        }
        // Ensure user owns this review
        if (review.userId.toString() !== req.user.id) {
            return res.status(401).json({ message: 'Not authorized to view this review' });
        }
        res.json(review);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Delete review from history
// @route   DELETE /api/reviews/:id
// @access  Private
export const deleteReview = async (req, res) => {
    try {
        const review = await Review.findById(req.params.id);
        if (!review) {
            return res.status(404).json({ message: 'Review not found' });
        }
        if (review.userId.toString() !== req.user.id) {
            return res.status(401).json({ message: 'Not authorized to delete this review' });
        }
        await review.deleteOne();
        res.json({ message: 'Review deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Generate and download PDF Report of Review
// @route   GET /api/reviews/:id/pdf
// @access  Private
export const generatePdfReport = async (req, res) => {
    try {
        const review = await Review.findById(req.params.id);
        if (!review) {
            return res.status(404).json({ message: 'Review not found' });
        }
        if (review.userId.toString() !== req.user.id) {
            return res.status(401).json({ message: 'Not authorized to fetch report' });
        }

        // Initialize PDF Document
        const doc = new PDFDocument({ margin: 50, size: 'A4' });

        // Set response headers for PDF download
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=Code_Review_${review._id}.pdf`);

        doc.pipe(res);

        // Header Style (Primary Purple Accent)
        doc.fillColor('#8b5cf6')
           .font('Helvetica-Bold')
           .fontSize(24)
           .text('AI CODE REVIEW REPORT', { align: 'center' });
        
        doc.moveDown(0.5);
        doc.fillColor('#6b7280')
           .font('Helvetica')
           .fontSize(10)
           .text(`Review ID: ${review._id} | Date: ${new Date(review.createdAt).toLocaleDateString()}`, { align: 'center' });
        
        doc.moveDown(1.5);

        // General Info Section
        doc.fillColor('#000000')
           .font('Helvetica-Bold')
           .fontSize(14)
           .text('Metadata');
        doc.strokeColor('#e5e7eb').lineWidth(1).moveTo(50, doc.y).lineTo(540, doc.y).stroke();
        doc.moveDown(0.5);

        doc.font('Helvetica')
           .fontSize(11)
           .fillColor('#374151')
           .text(`Title: ${review.title}`)
           .text(`Language: ${review.language.toUpperCase()}`);
        
        doc.moveDown(1.5);

        // Explanation Section
        doc.font('Helvetica-Bold')
           .fontSize(14)
           .fillColor('#000000')
           .text('Code Explanation');
        doc.strokeColor('#e5e7eb').moveTo(50, doc.y).lineTo(540, doc.y).stroke();
        doc.moveDown(0.5);

        doc.font('Helvetica')
           .fontSize(11)
           .fillColor('#4b5563')
           .text(review.reviewResult.explanation, { align: 'justify', lineGap: 4 });

        doc.moveDown(1.5);

        // Complexity Analysis Section
        doc.font('Helvetica-Bold')
           .fontSize(14)
           .fillColor('#000000')
           .text('Complexity Analysis');
        doc.strokeColor('#e5e7eb').moveTo(50, doc.y).lineTo(540, doc.y).stroke();
        doc.moveDown(0.5);

        doc.font('Helvetica-Bold')
           .fontSize(11)
           .fillColor('#06b6d4')
           .text(`Time Complexity: ${review.reviewResult.complexity.time}`)
           .text(`Space Complexity: ${review.reviewResult.complexity.space}`);
        
        doc.moveDown(0.5);
        doc.font('Helvetica')
           .fontSize(11)
           .fillColor('#4b5563')
           .text(review.reviewResult.complexity.explanation);

        doc.moveDown(1.5);

        // Bugs & Vulnerabilities
        doc.font('Helvetica-Bold')
           .fontSize(14)
           .fillColor('#000000')
           .text('Bugs & Issues Detected');
        doc.strokeColor('#e5e7eb').moveTo(50, doc.y).lineTo(540, doc.y).stroke();
        doc.moveDown(0.5);

        const bugs = review.reviewResult.bugs;
        if (!bugs || bugs.length === 0) {
            doc.font('Helvetica-Oblique')
               .fontSize(11)
               .fillColor('#10b981')
               .text('No bugs or issues detected! Clean code.');
        } else {
            bugs.forEach((bug, index) => {
                // Bug Title / Line
                const severityColor = bug.severity === 'High' ? '#ef4444' : (bug.severity === 'Medium' ? '#f59e0b' : '#3b82f6');
                doc.fillColor(severityColor)
                   .font('Helvetica-Bold')
                   .fontSize(11)
                   .text(`[${bug.severity}] Issue #${index + 1} (Line ${bug.line})`);
                
                doc.font('Helvetica')
                   .fontSize(10)
                   .fillColor('#374151')
                   .text(`Description: ${bug.description}`)
                   .fillColor('#10b981')
                   .text(`Recommended Fix: ${bug.fix}`);
                
                doc.moveDown(0.8);
            });
        }

        doc.moveDown(1.5);

        // Optimizations
        doc.font('Helvetica-Bold')
           .fontSize(14)
           .fillColor('#000000')
           .text('Optimization Suggestions');
        doc.strokeColor('#e5e7eb').moveTo(50, doc.y).lineTo(540, doc.y).stroke();
        doc.moveDown(0.5);

        const opts = review.reviewResult.optimizations;
        if (!opts || opts.length === 0) {
            doc.font('Helvetica-Oblique')
               .fontSize(11)
               .fillColor('#10b981')
               .text('No major optimizations suggested. Performance appears optimal.');
        } else {
            opts.forEach((opt, index) => {
                doc.fillColor('#8b5cf6')
                   .font('Helvetica-Bold')
                   .fontSize(11)
                   .text(`Suggestion #${index + 1}`);
                
                doc.font('Helvetica')
                   .fontSize(10)
                   .fillColor('#4b5563')
                   .text(opt.description);

                doc.moveDown(0.6);
            });
        }

        // End PDF creation
        doc.end();

    } catch (error) {
        console.error('PDF Generation Error:', error);
        res.status(500).json({ message: error.message });
    }
};
