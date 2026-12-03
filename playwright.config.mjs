import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./e2e',fullyParallel:true,forbidOnly:!!process.env.CI,retries:0,
 use:{baseURL:'http://127.0.0.1:8080',browserName:'chromium',trace:'retain-on-failure'},
 webServer:{command:'python3 -m http.server 8080 --bind 127.0.0.1 --directory dist',url:'http://127.0.0.1:8080',reuseExistingServer:!process.env.CI,timeout:30000}
});
