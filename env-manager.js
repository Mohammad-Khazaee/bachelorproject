const { ipcMain, app } = require('electron');
const path = require('path');
const fs = require('fs');

// ==========================================
// ENV FILE CONFIGURATION
// ==========================================

// Writable application data directory
const userDataPath = app.getPath('userData');

// .env file location
const envPath = path.join(userDataPath, '.env');

// Create directory if it doesn't exist
if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
}

// Create .env if it doesn't exist
if (!fs.existsSync(envPath)) {
    fs.writeFileSync(envPath, '', 'utf8');
}

// ==========================================
// GET SERIAL PORT
// ==========================================

function getSerialPort() {

    try {

        if (!fs.existsSync(envPath)) return '';

        const content = fs.readFileSync(envPath, 'utf8');

        const match = content.match(/^SERIAL_PORT\s*=\s*(.*)$/m);

        return match
            ? match[1].trim().replace(/^["']|["']$/g, '')
            : '';

    } catch (e) {

        console.error('Error reading .env:', e);

        return '';

    }

}

// ==========================================
// SET SERIAL PORT
// ==========================================

function setSerialPort(newValue) {

    try {

        let content = '';

        if (fs.existsSync(envPath)) {
            content = fs.readFileSync(envPath, 'utf8');
        }

        if (/^SERIAL_PORT\s*=/m.test(content)) {

            content = content.replace(
                /^SERIAL_PORT\s*=.*$/m,
                `SERIAL_PORT=${newValue}`
            );

        } else {

            content = content.trim();

            if (content.length > 0) {
                content += '\n';
            }

            content += `SERIAL_PORT=${newValue}\n`;

        }

        fs.writeFileSync(envPath, content, 'utf8');

        // Update current session environment
        process.env.SERIAL_PORT = newValue;

        console.log('Serial port updated:', newValue);

        return { success: true };

    } catch (err) {

        console.error('Error writing .env:', err);

        return {
            success: false,
            error: err.message
        };

    }

}

// ==========================================
// IPC HANDLERS
// ==========================================

ipcMain.handle('get-serial-port', () => {

    return getSerialPort();

});

ipcMain.handle('set-serial-port', (event, value) => {

    return setSerialPort(String(value).trim());

});

// ==========================================
// DEBUG
// ==========================================

console.log('env-manager loaded');
console.log('.env location:', envPath);