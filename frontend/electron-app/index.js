// npm install --save-dev concurrently wait-on electron
// const { app, BrowserWindow } = require('electron');
// const path = require('path');
import { app, BrowserWindow } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// const { spawn } = require('child_process');
import { spawn } from 'child_process';
let djangoProcess = null;

function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            contextIsolation: true
        }
    });

    // win.loadURL('http://localhost:5173');
    // win.loadFile(path.join(__dirname, '../dist/index.html'));
    win.loadURL('http://localhost:5173');
    win.maximize();
}

function startDjango() {
    djangoProcess = spawn(
        '../env/bin/python',
        ['../backend/manage.py', 'runserver', '8000'],
    );

    djangoProcess.stdout.on('data', data => {
        console.log(data.toString());
    });

    djangoProcess.stderr.on('data', data => {
        console.error(data.toString());
    });
}

app.whenReady().then(() => {
    startDjango();

    setTimeout(() => {
        createWindow();
    }, 3000);
});

app.on('window-all-closed', () => {
    if (djangoProcess) {
        djangoProcess.kill();
    }

    if (process.platform !== 'darwin') {
        app.quit();
    }
});