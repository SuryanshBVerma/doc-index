import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import healthRouter from './routes/health.js'
import authRouter from './routes/auth.js'
import meRouter from './routes/me.js'
import documentsRouter from './routes/documents.js'
import searchRouter from './routes/search.js'

const app = express()
app.use(cors())
app.use(express.json())

app.use('/api/health', healthRouter)
app.use('/api/auth', authRouter)
app.use('/api/me', meRouter)
app.use('/api/documents', documentsRouter)
app.use('/api/search', searchRouter)

const port = process.env.PORT || 4000
app.listen(port, () => {
  console.log(`backend listening on http://localhost:${port}`)
})
