import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from '@/app/app'
import { createServices } from '@/app/services'
import { reportError } from '@/lib/report-error'

import '@/app/global.css'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root')

const services = createServices()

createRoot(root, { onCaughtError: reportError, onUncaughtError: reportError }).render(
  <StrictMode>
    <App services={services} />
  </StrictMode>,
)
