/// <reference types="vitest/config" />
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const KIT_WAVE = /[\\/]components-kit[\\/](wave\d+)-/

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: true },
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        frame: resolve(import.meta.dirname, 'frame.html')
      },
      output: {
        // 仅组件包共用的模块（如图标）会留在 components-kit，与 wave 分包互相引用；
        // 必须按源码顺序初始化，否则 Demo 顶层常量会读到 undefined，画廊整页白屏。
        strictExecutionOrder: true,
        codeSplitting: {
          groups: [{
            // 组件包按批次分包：wave2-* 至 wave8-* 各自成块（kit-wave2 … kit-wave8），首批留在 components-kit。
            test: KIT_WAVE,
            debugName: 'kit-wave',
            name: id => 'kit-' + KIT_WAVE.exec(id)![1],
            // 不收入 React、catalog 等公共依赖，否则首屏会被迫加载整个组件包。
            includeDependenciesRecursively: false
          }, {
            // 注册表数据随每批上架增长，且被 lib/url 静态引入首屏；单独成块，避免与 react-dom 合并后超过 500 kB。
            test: /[\\/]generated[\\/]components-catalog\.json$/,
            name: 'components-catalog',
            includeDependenciesRecursively: false
          }, {
            // classic-base / classic-complex 直接引入注册表源文件，同样随上架增长；拆出后 components-kit 不再逼近 500 kB，且仍随画廊懒加载。
            test: /[\\/]registry[\\/]components-registry\.json$/,
            name: 'components-registry',
            includeDependenciesRecursively: false
          }]
        }
      }
    }
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 30000
  }
})
