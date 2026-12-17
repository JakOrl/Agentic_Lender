//=============================================
// Express App
// Builds the app without hosting it on a port for testing reasons
//=============================================

const express = require('express');
const cors = require('cors');
const {authenticate} = require('./middleware/auth');
const app = express();

//=================================
// CORS: CORS_ORIGIN is one origin, or several separated by commas,
// so the deployed web app and localhost can both call Core
//=================================
const corsOrigins = (process.env.CORS_ORIGIN || '').split(',').map((origin) => origin.trim()).filter(Boolean);
app.use(cors({origin: corsOrigins.length > 1 ? corsOrigins : corsOrigins[0]}));
app.use(express.json());


//=================================
// Health Check (public) endpoint
//=================================

app.get('/health', (req, res) =>{
    res.json({ status:'ok'});
});


//=======================================================
// Current user check
// Returns who the caller is, testing for mobile and web
// to check login logic
//=======================================================
app.get('/me', authenticate, (req, res) =>{
    res.json(req.user);
});

//=======================================================
// Properties handler, takes properties data via /post 
// returns properties from db via /get
// validates and authorises based on uid, please view
// documentation
// Create account end point for Underwriters and brokers
// Support and feedback from any signed in user
//=======================================================
app.use('/properties', require('./routes/properties'));
app.use('/applications', require('./routes/application'));
app.use('/users', require('./routes/users'));
app.use('/feedback', require('./routes/feedback'));
//========================================================
// Error Handler
// Turns unexpected errors into a json 500 instead of html
// Must be the last app.use
//========================================================
app.use((err, req, res, next) =>{
    const status = err.status || err.statusCode;
    if (status >= 400 && status < 500){
        const message = err.type === 'entity.parse.failed' ? 'Request body is not valid JSON' : err.message;
        return res.status(status).json({error: message});
    }
    console.error(err);
    res.status(500).json({error: 'Internal server error'});
});

module.exports = app;
