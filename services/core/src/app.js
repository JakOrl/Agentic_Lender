//=============================================
// Express App
// Builds the app without hosting it on a port for testing reasons
//=============================================

const express = require('express');
const cors = require('cors');
const {authenticate} = require('./middleware/auth');
const app = express();

app.use(cors({origin: process.env.CORS_ORIGIN}));
app.use(express.json());

//=================================
// Health Check (public) endpoint
//=================================

app.get('/health', (req, res) =>{
    res.json({ status:'ok'});
});

module.exports = app;

//=======================================================
// Current user check
// Returns who the caller is, testing for mobile and web
// to check login logic
//=======================================================
app.get('/me', authenticate, (req, res) =>{
    res.json(req.user);
});

//========================================================
// Error Handler
// Turns unexpected errors into a json 500 instead of html
// Must be the last app.use
//========================================================
app.use((err, req, res, next) =>{
    console.error(err);
    res.status(500).json({error: 'Internal server error'});
});

