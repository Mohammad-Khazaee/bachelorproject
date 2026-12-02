const { app, BrowserWindow ,ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const createWindow = () => {

    const win = new BrowserWindow({
        width: 800,
        height: 600,

        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    win.loadFile('index.html');
};

app.whenReady().then(() => {

    // Load modules after Electron is ready
    require('./env-manager');
    require('./serial');

    ipcMain.handle('get-tags-data', async () => {
      try {
          const filePath = path.join(
              app.getPath('userData'),
              'data.json'
          );

          const content = fs.readFileSync(filePath, 'utf8');

          return JSON.parse(content);

      } catch (error) {
          console.error('Error reading data.json:', error);
          return [];
      }
    });

    createWindow();

    app.on('activate', () => {

        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }

    });

});

app.on('window-all-closed', () => {

    if (process.platform !== 'darwin') {
        app.quit();
    }

});