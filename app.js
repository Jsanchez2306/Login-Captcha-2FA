const path = require('path');
const express = require('express');
const session = require('express-session');
const app = express();
require('dotenv').config({
	path: path.resolve(),
	quiet: true
  });

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({ 
    secret: 'tu_secreto', // Cambia esto por un valor seguro en producción    
    resave: false,    
    saveUninitialized: true,    
    cookie: { secure: false } // true si usas HTTPS 
}));

const authRoutes = require('./routes/auth');
app.use('/', authRoutes); 

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor escuchando en http://localhost:${PORT}`);
});