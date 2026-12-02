const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');
const chokidar = require('chokidar');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

// ==========================================
// FILE PATH CONFIGURATION
// ==========================================

// Wait until Electron is ready before using app.getPath()
const userDataPath = app.getPath('userData');

// Writable paths
const fileName = path.join(userDataPath, 'data.json');
const envPath = path.join(userDataPath, '.env');

// Original files inside application resources
const originalDataPath = app.isPackaged
    ? path.join(process.resourcesPath, 'data.json')
    : path.join(app.getAppPath(), 'data.json');

const originalEnvPath = app.isPackaged
    ? path.join(process.resourcesPath, '.env')
    : path.join(app.getAppPath(), '.env');

// Create user data directory if necessary
if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
}

// Copy initial files only if they don't already exist
if (!fs.existsSync(fileName)) {

    if (fs.existsSync(originalDataPath)) {
        fs.copyFileSync(originalDataPath, fileName);
    } else {
        fs.writeFileSync(fileName, '[]', 'utf8');
    }

}

if (!fs.existsSync(envPath)) {

    if (fs.existsSync(originalEnvPath)) {
        fs.copyFileSync(originalEnvPath, envPath);
    } else {
        fs.writeFileSync(envPath, '', 'utf8');
    }

}

// ==========================================
// LOAD ENVIRONMENT VARIABLES
// ==========================================

dotenv.config({
    path: envPath,
    override: true
});

// ==========================================
// VARIABLES
// ==========================================

let data = [];
let port = null;
let parser = null;
let currentPath = null;

// ==========================================
// READ EXISTING DATA
// ==========================================

try {

    if (fs.existsSync(fileName)) {
        data = JSON.parse(fs.readFileSync(fileName, 'utf8'));
    }

} catch (error) {

    console.log('Error reading JSON file:', error.message);

}

// ==========================================
// SAVE DATA FUNCTION
// ==========================================

function saveData() {

    try {

        fs.writeFileSync(
            fileName,
            JSON.stringify(data, null, 2),
            'utf8'
        );

    } catch (error) {

        console.log('Error saving data.json:', error.message);

    }

}

// ==========================================
// CONNECT TO SERIAL PORT
// ==========================================

function connectSerial(path) {

    if (!path) {
        console.log('Serial path is empty!');
        return;
    }

    if (path === currentPath && port) {
        return;
    }

    console.log('Changing Serial Port to:', path);

    if (port) {

        if (port.isOpen) {

            port.close((err) => {

                if (err) {
                    console.log('Error closing port:', err.message);
                }

                openNewPort(path);

            });

        } else {

            openNewPort(path);

        }

    } else {

        openNewPort(path);

    }

}

// ==========================================
// OPEN NEW SERIAL PORT
// ==========================================

function openNewPort(path) {

    currentPath = path;

    port = new SerialPort({
        path: path,
        baudRate: 115200,
        autoOpen: false
    });

    parser = port.pipe(
        new ReadlineParser({ delimiter: '\n' })
    );

    port.open((err) => {

        if (err) {

            console.log('Serial Open Error:', err.message);

            currentPath = null;
            port = null;
            parser = null;

            return;

        }

        console.log('Serial Connected:', path);

    });

    // ======================================
    // RECEIVE SERIAL DATA
    // ======================================

    parser.on('data', (line) => {

        try {

            const received = JSON.parse(line.trim());

            console.log('received:', received);

            const index = data.findIndex(
                item => item.tag_id === received.tag_id
            );

            if (index !== -1) {

                if (received.source === 'local') {
                    data[index].local_db = received.db;
                }

                if (received.source === 'remote') {
                    data[index].remote_db = received.db;
                    data[index].nearbed = received.db > -50;
                }

                if (received.source === 'local' && received.db > -50) {
                    data[index].sanitized = true;
                }

                if (
                    received.source === 'remote' &&
                    received.db > -50 &&
                    data[index].local_db < -50
                ) {
                    data[index].sanitized = false;
                }

                console.log('Updated:', data[index]);

            } else {

                const jsonData = {
                    tag_id: received.tag_id,
                    sanitized: received.sanitized
                };

                if (received.source === 'local') {
                    jsonData.local_db = received.db;
                    jsonData.nearbed = received.nearbed;
                }

                if (received.source === 'remote') {
                    jsonData.remote_db = received.db;
                    jsonData.nearbed = received.db > -50;
                }

                if (received.source === 'local' && received.db > -50) {
                    jsonData.sanitized = true;
                }

                data.push(jsonData);

                console.log('New Tag Added:', jsonData);

            }

            // Save to writable user data directory
            saveData();

        } catch (error) {

            console.log('Invalid data:', line);
            console.log(error.message);

        }

    });

    port.on('error', (err) => {
        console.log('Serial Error:', err.message);
    });

}

// ==========================================
// INITIAL SERIAL CONNECTION
// ==========================================

connectSerial(process.env.SERIAL_PORT);

// ==========================================
// WATCH .ENV FILE CHANGES
// ==========================================

const watcher = chokidar.watch(envPath, {
    persistent: true,
    ignoreInitial: true
});

watcher.on('change', () => {

    console.log('.env file changed!');

    // Reload environment variables
    dotenv.config({
        path: envPath,
        override: true
    });

    const newPath = process.env.SERIAL_PORT;

    if (newPath && newPath !== currentPath) {

        console.log('New Serial Path:', newPath);

        connectSerial(newPath);

    }

});

watcher.on('error', (error) => {
    console.log('Environment watcher error:', error.message);
});

// ==========================================
// DEBUG PATHS
// ==========================================

console.log('Application user data:', userDataPath);
console.log('Data JSON path:', fileName);
console.log('Environment path:', envPath);