
import initSqlJs from 'sql.js';
import type { SqlJsStatic, Database } from 'sql.js';
import type { TranscriptEntry } from '../types';

let db: Database | null = null;
let SQL: SqlJsStatic | null = null;

const DB_NAME = 'voice-assistant.db';

// Function to save the database to localStorage
const saveDatabase = () => {
    if (db) {
        const data = db.export();
        // Using JSON.stringify with Array.from to correctly serialize Uint8Array
        localStorage.setItem(DB_NAME, JSON.stringify(Array.from(data)));
    }
};

// Initialize the database
export const initDb = async (): Promise<void> => {
    if (db) return;
    try {
        SQL = await initSqlJs({
            locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/${file}`
        });
        
        const savedDb = localStorage.getItem(DB_NAME);
        if (savedDb) {
            const dbData = new Uint8Array(JSON.parse(savedDb));
            db = new SQL.Database(dbData);
        } else {
            db = new SQL.Database();
        }

        // Create table if it doesn't exist
        const createTableQuery = `
            CREATE TABLE IF NOT EXISTS transcripts (
                id TEXT PRIMARY KEY,
                sender TEXT NOT NULL,
                text TEXT NOT NULL
            );
        `;
        db.run(createTableQuery);
        saveDatabase();
    } catch (error) {
        console.error("Failed to initialize database:", error);
    }
};

// Get all transcripts from the database
export const getTranscripts = (): TranscriptEntry[] => {
    if (!db) {
        console.error("Database not initialized.");
        return [];
    }
    try {
        const res = db.exec("SELECT * FROM transcripts ORDER BY id ASC");
        if (res.length === 0) {
            return [];
        }
        const transcripts: TranscriptEntry[] = res[0].values.map(row => ({
            id: row[0] as string,
            sender: row[1] as 'user' | 'assistant',
            text: row[2] as string,
        }));
        return transcripts;
    } catch (error) {
        console.error("Failed to get transcripts:", error);
        return [];
    }
};

// Add a new transcript to the database
export const addTranscript = (entry: TranscriptEntry): void => {
    if (!db) {
        console.error("Database not initialized.");
        return;
    }
    try {
        db.run("INSERT INTO transcripts (id, sender, text) VALUES (?, ?, ?)", [entry.id, entry.sender, entry.text]);
        saveDatabase();
    } catch (error) {
        console.error("Failed to add transcript:", error);
    }
};
