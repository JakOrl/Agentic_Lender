//=============================================
// Express App
// Builds the app without hosting it on a port for testing reasons
//=============================================

const express = require('express');
const cors = require('cors');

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