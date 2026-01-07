package database

import (
	"database/sql"
	"log"
	"os"

	_ "github.com/mattn/go-sqlite3"
)

// global varuable
var DB *sql.DB

// InitDB initializes the database connection
func InitDB() *sql.DB {
	var err error
	DB, err = sql.Open("sqlite3", "./forum.db")
	if err != nil {
		log.Fatalf("Failed to open database: %v", err)
	}

	// Test connection
	if err = DB.Ping(); err != nil {
		log.Fatalf("Failed to ping database: %v", err)
	}

	// Read schema.sql file
	schema, err := os.ReadFile("internal/database/migrations/schema.sql")
	if err != nil {
		log.Fatalf("Failed to read schema file: %v", err)
	}

	// Execute schema
	_, err = DB.Exec(string(schema))
	if err != nil {
		log.Fatalf("Failed to execute schema: %v", err)
	}
	return DB
}
