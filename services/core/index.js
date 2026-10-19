require('dotenv').config()


const app = require('./src/app');

//==============================
// Port we open things at
//==============================
const PORT = process.env.PORT || 5000;


app.listen(PORT, () => {
    console.log(`AL-Core running on port ${PORT}`);
});