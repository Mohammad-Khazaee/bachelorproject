const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');
const fs = require('fs');

const port = new SerialPort({
    path: '/dev/ttyUSB0',
    baudRate: 115200
});

const parser = port.pipe(
    new ReadlineParser({ delimiter: '\n' })
);

const fileName = 'data.json';

let data = [];

// خواندن اطلاعات قبلی از فایل
if (fs.existsSync(fileName)) {
    try {
        data = JSON.parse(fs.readFileSync(fileName, 'utf8'));
    } catch (error) {
        console.log('Error reading JSON file:', error.message);
    }
}

parser.on('data', (line) => {

    try {

        const received = JSON.parse(line.trim());

        console.log("received" , received);

        // بررسی وجود tag_id
        const index = data.findIndex(
            item => item.tag_id === received.tag_id
        );

        if (index !== -1) {

            // آپدیت اطلاعات تگ موجود

            // ذخیره db بر اساس source
            if (received.source === 'local') {
                data[index].local_db = received.db;
            }

            if (received.source === 'remote') {
                data[index].remote_db = received.db;

                // تعیین nearbed بر اساس remote_db
                data[index].nearbed = received.db > -50;
            }

            // بررسی شرط sanitized
            if (received.source === 'local' && received.db > -50) {
                data[index].sanitized = true;
            }

            if (received.source === 'remote' && received.db > -50 && data[index].local_db < -50) {
                data[index].sanitized = false;
            }

            console.log('Updated:', data[index]);

        } else {

            // ایجاد تگ جدید
            const jsonData = {
                tag_id: received.tag_id,
                sanitized: received.sanitized
            };

            // مقداردهی db بر اساس source
            if (received.source === 'local') {
                jsonData.local_db = received.db;
                jsonData.nearbed = received.nearbed;
            }

            if (received.source === 'remote') {
                jsonData.remote_db = received.db;

                // تعیین nearbed بر اساس remote_db
                jsonData.nearbed = received.db > -50;
            }

            // بررسی شرط sanitized
            if (received.source === 'local' && received.db > -50) {
                jsonData.sanitized = true;
            }

            data.push(jsonData);

            console.log('New Tag Added:', jsonData);
        }

        // ذخیره اطلاعات در فایل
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