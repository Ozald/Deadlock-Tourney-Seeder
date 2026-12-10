import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Register from './pages/Register.jsx'
import Home from './pages/Home.jsx'
import Queue from './pages/Queue.jsx'
import Manager from './pages/Manager.jsx'
import Navbar from './components/Navbar.jsx'

function App() {
  return (
    <Router>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/register" element={<Register />} />
        <Route path="/queue" element={<Queue />} />
        <Route path="/manager" element={<Manager />} />
      </Routes>
    </Router>
  )
}

export default App
