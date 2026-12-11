// Loaded after the first render (see LazyMotion in providers.tsx): the animation engine
// stays out of the start-up bundle. domMax adds layout animations on top of domAnimation.
import { domMax } from 'framer-motion'

export default domMax
