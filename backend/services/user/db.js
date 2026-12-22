const { Pool } = require("pg");
const { databaseConfig } = require("../../shared/database-config");

module.exports = new Pool(databaseConfig());
