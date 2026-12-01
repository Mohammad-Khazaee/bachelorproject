const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');
const chokidar = require('chokidar');
const dotenv = require('dotenv');
const fs = require('fs');

// خواندن تنظیمات env
dotenv.config();

const fileName = 'data.json';

let data = [];
let port = null;
let parser = null;
let currentPath = null;

// خواندن اطلاعات قبلی از فایل
if (fs.existsSync(fileName)) {
    try {
        data = JSON.parse(fs.readFileSync(fileName, 'utf8'));
    } catch (error) {
        console.log('Error reading JSON file:', error.message);
    }
}


// تابع اتصال به پورت سریال
function connectSerial(path) {

    if (!path) {
        console.log('Serial path is empty!');
        return;
    }

    // جلوگیری از اتصال مجدد به همان پورت
    if (path === currentPath && port) {
        return;
    }

    console.log('Changing Serial Port to:', path);

    // بستن پورت قبلی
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


// باز کردن پورت جدید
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
            return;
        }

        console.log('Serial Connected:', path);

    });


    // دریافت اطلاعات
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

            fs.writeFileSync(
                fileName,
                JSON.stringify(data, null, 2),
                'utf8'
            );

        } catch (error) {

            console.log('Invalid data:', line);

        }

    });


    port.on('error', (err) => {
        console.log('Serial Error:', err.message);
    });

}


// اتصال اولیه
connectSerial(process.env.SERIAL_PORT);


// مانیتور کردن فایل env
const watcher = chokidar.watch('.env', {
    persistent: true,
    ignoreInitial: true
});

watcher.on('change', () => {

    console.log('.env file changed!');

    // خواندن مجدد تنظیمات
    dotenv.config({ override: true });

    const newPath = process.env.SERIAL_PORT;

    if (newPath && newPath !== currentPath) {

        console.log('New Serial Path:', newPath);

        connectSerial(newPath);

    }

});