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

parser.on('data', (line) => {

    try {

        const received = JSON.parse(line.trim());

        // استخراج فیلدهای موردنظر
        const jsonData = {
            tag_number: received.tag_number,
            tag_id: received.tag_id,
            db: received.db,
            sanitized: received.sanitized,
            nearbed: received.nearbed
        };

        // اضافه کردن رکورد به آرایه
        data.push(jsonData);

        // ذخیره در فایل JSON
        fs.writeFileSync(
            fileName,
            JSON.stringify(data, null, 2),
            'utf8'
        );

        console.log('Received:', jsonData);

    } catch (error) {

        console.log('Invalid data:', line);

    }

});

port.on('error', (err) => {
    console.log('Serial Error:', err.message);
});