import { defineConfig,webkit } from '@playwright/test'
import {existsSync} from 'node:fs'
// 5186 可能被正式项目（非本实验目录）的开发服务占用；本实验固定用 5190，避免复用陈旧服务。
const baseURL='http://127.0.0.1:5190'
const cached=process.env.HOME+'/Library/Caches/ms-playwright/webkit-2405/pw_run.sh'
const executablePath=process.env.WEBKIT_PATH??(!existsSync(webkit.executablePath())&&existsSync(cached)?cached:undefined)
export default defineConfig({
  testDir:'./tests',testMatch:'**/*.spec.ts',workers:1,
  projects:[{name:'chromium',use:{browserName:'chromium',channel:'chromium'}},
    {name:'webkit',use:{browserName:'webkit',launchOptions:{executablePath}}}],
  use:{baseURL,viewport:{width:1440,height:900},screenshot:'only-on-failure'},
  webServer:{command:'node node_modules/vite/bin/vite.js --port 5190 --strictPort',url:baseURL,reuseExistingServer:false}
})
