import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import './App.css';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Classifier from './pages/Classifier';
import Records from './pages/Records';
import Statistics from './pages/Statistics';
import Categories from './pages/Categories';

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [apiHealthy, setApiHealthy] = useState(false);

  useEffect(() => {
    // Check API health
    const checkHealth = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/health');
        setApiHealthy(response.ok);
      } catch (error) {
        console.error('API health check failed:', error);
        setApiHealthy(false);
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 30000); // Check every 30 seconds
    return () => clearInterval(interval);
  }, []);

  return (
    <Router>
      <div className="app">
        <Header apiHealthy={apiHealthy} onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
        <div className="app-container">
          <Sidebar isOpen={sidebarOpen} />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/classify" element={<Classifier />} />
              <Route path="/records" element={<Records />} />
              <Route path="/statistics" element={<Statistics />} />
              <Route path="/categories" element={<Categories />} />
            </Routes>
          </main>
        </div>
      </div>
    </Router>
  );
}

export default App;
