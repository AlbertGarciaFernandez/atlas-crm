import {defineConfig} from '@playwright/test';

const port=process.env.ATLAS_E2E_PORT??'4173';
if(!/^\d{1,5}$/.test(port)||Number(port)<1024||Number(port)>65535)throw new Error('ATLAS_E2E_PORT must be an integer between 1024 and 65535.');
const baseURL=`http://127.0.0.1:${port}`;

export default defineConfig({
 testDir:'./e2e',fullyParallel:true,forbidOnly:!!process.env.CI,retries:0,
 use:{baseURL,browserName:'chromium',trace:'retain-on-failure'},
 webServer:{command:`python3 scripts/serve-e2e.py ${port}`,url:baseURL,reuseExistingServer:false,env:{ATLAS_FIRST_RUN:'starter'},timeout:30000,stderr:'pipe'}
});
