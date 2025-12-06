const mysql = require('mysql');

const dbConfig = {
  host: 'localhost',
  user: 'solar_go',
  password: 'SolarGo_2025!',
  port: 3306,
  database: 'solar_go'
};

module.exports = {
  dbConfig,
  createPool: function() {
    return mysql.createPool(dbConfig);
  }
};
