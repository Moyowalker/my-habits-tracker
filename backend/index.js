const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

mongoose.connect(process.env.MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(() => console.log('Connected to MongoDB'))
    .catch(err => console.error('MongoDB connection error:', err));

const habitSchema = new mongoose.Schema({
    name: String,
    completed: { type: Boolean, default: false },
    date: String,
    emoji: { type: String, default: '' },
    category: { type: String, default: 'General' },
    streak: { type: Number, default: 0 },
    lastCompleted: { type: String, default: '' }
});
const Habit = mongoose.model('Habit', habitSchema);

const checkKey = (req, res, next) => {
    const key = req.headers['x-secret-key'];
    if (key !== process.env.SECRET_KEY) return res.status(403).send('Forbidden');
    next();
};

app.get('/habits', checkKey, async (req, res) => {
    try {
        const habits = await Habit.find();
        res.json(habits);
    } catch {
        res.status(500).json({ error: 'Failed to fetch habits' });
    }
});

app.post('/habits', checkKey, async (req, res) => {
    try {
        const { name, completed, date, emoji, category } = req.body;
        if (!name || !name.trim()) return res.status(400).json({ error: 'Habit name is required' });
        const habit = new Habit({
            name: name.trim(),
            completed: completed || false,
            date: date || '',
            emoji: emoji || '',
            category: category || 'General'
        });
        await habit.save();
        res.status(201).json(habit);
    } catch {
        res.status(500).json({ error: 'Failed to create habit' });
    }
});

app.put('/habits/:id', checkKey, async (req, res) => {
    try {
        const { completed, date } = req.body;
        const habit = await Habit.findById(req.params.id);
        if (!habit) return res.status(404).json({ error: 'Habit not found' });

        const today = new Date().toDateString();
        const yesterday = new Date(Date.now() - 86400000).toDateString();

        let { streak, lastCompleted } = habit;

        if (completed) {
            if (lastCompleted === yesterday) {
                streak += 1;
            } else if (lastCompleted !== today) {
                streak = 1;
            }
            lastCompleted = today;
        }

        const updated = await Habit.findByIdAndUpdate(
            req.params.id,
            { completed, date, streak, lastCompleted },
            { new: true }
        );
        res.json(updated);
    } catch {
        res.status(500).json({ error: 'Failed to update habit' });
    }
});

app.delete('/habits/:id', checkKey, async (req, res) => {
    try {
        await Habit.findByIdAndDelete(req.params.id);
        res.sendStatus(204);
    } catch {
        res.status(500).json({ error: 'Failed to delete habit' });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
