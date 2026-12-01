// env-manager.js
const { ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// مسیر فایل .env (کنار main.js)
const envPath = path.join(__dirname, '.env');

function getSerialPort() {
    try {
        if (!fs.existsSync(envPath)) return '';
        const content = fs.readFileSync(envPath, 'utf8');
        const match = content.match(/^SERIAL_PORT\s*=\s*(.*)$/m);
        return match ? match[1].trim().replace(/^["']|["']$/g, '') : '';
    } catch (e) {
        console.error('Error reading .env:', e);
        return '';
    }
}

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
            content = content.trim() + `\nSERIAL_PORT=${newValue}\n`;
        }

        fs.writeFileSync(envPath, content, 'utf8');
        process.env.SERIAL_PORT = newValue;   // برای همین session

        return { success: true };
    } catch (err) {
        console.error('Error writing .env:', err);
        return { success: false, error: err.message };
    }
}

// IPC handlers
ipcMain.handle('get-serial-port', () => {
    return getSerialPort();
});

ipcMain.handle('set-serial-port', (event, value) => {
    return setSerialPort(String(value).trim());
});

console.log('env-manager loaded');