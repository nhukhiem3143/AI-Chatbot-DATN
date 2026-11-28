import { useEffect, useState } from 'react'
// import { Brain, RefreshCw, Save, SlidersHorizontal, MessageSquare, Sparkles, Plus, Trash2, AlertCircle } from 'lucide-react'
import { RefreshCw, Save, SlidersHorizontal, MessageSquare, Sparkles, Plus, Trash2, AlertCircle } from 'lucide-react'
import { adminService } from '../../services/adminService'
import type { BotConfigData } from '../../types'
import './BotConfigPage.css'

type Tab = 'prompt' | 'settings' | 'semantic' | 'responses' | 'suggestions'

export default function BotConfigPage() {
  const [config, setConfig] = useState<BotConfigData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>('settings')
  const [searchSemantic, setSearchSemantic] = useState('')

  const fetchConfig = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await adminService.getBotConfig()
      setConfig(data)
    } catch (e: any) {
      console.error(e)
      setError(e?.message || 'Không thể kết nối tới máy chủ để lấy dữ liệu cấu hình.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchConfig()
  }, [])

  const handleSave = async () => {
    if (!config) return
    setSaving(true)
    setMessage(null)
    try {
      await adminService.updateBotConfig(config)
      setMessage({ type: 'success', text: 'Đã ghi dữ liệu xuống file cấu hình thành công!' })
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.message || 'Lưu thất bại. Vui lòng kiểm tra lại Backend.' })
    } finally {
      setSaving(false)
    }
  }

  // Helper cập nhật state lồng nhau
  const updateConfig = (path: string, value: any) => {
    setConfig((prev) => {
      if (!prev) return prev
      const newConfig = JSON.parse(JSON.stringify(prev))
      let current = newConfig
      const keys = path.split('.')
      for (let i = 0; i < keys.length - 1; i++) {
        current = current[keys[i]]
      }
      current[keys[keys.length - 1]] = value
      return newConfig
    })
    setMessage(null)
  }

  if (loading) {
    return <div className="page"><div className="empty" style={{ padding: 40, textAlign: 'center' }}>Đang tải dữ liệu từ Backend...</div></div>
  }

  if (error || !config) {
    return (
      <div className="page">
        <div className="card" style={{ padding: 40, textAlign: 'center' }}>
          <AlertCircle size={48} style={{ color: 'var(--rose)', margin: '0 auto 16px' }} />
          <h2 style={{ marginBottom: 8 }}>Không thể tải cấu hình</h2>
          <p style={{ color: 'var(--muted)', marginBottom: 24 }}>{error || 'Dữ liệu trả về không hợp lệ.'}</p>
          <button className="btn btn-primary" onClick={fetchConfig}><RefreshCw size={16} /> Thử lại</button>
        </div>
      </div>
    )
  }

  const renderTabContent = () => {
    switch (activeTab) {
      // case 'prompt':
      //   return (
      //     <div className="card" style={{ padding: 20, height: '100%', display: 'flex', flexDirection: 'column' }}>
      //       <h3 className="tab-title"><Brain size={18} /> System Prompt (bot_config.yml)</h3>
      //       <p className="tab-desc">Dữ liệu đọc trực tiếp từ file YAML ở Backend.</p>
      //       <textarea
      //         className="form-control flex-1 font-mono"
      //         style={{ minHeight: '500px' }}
      //         value={config.system_prompt}
      //         onChange={(e) => updateConfig('system_prompt', e.target.value)}
      //       />
      //     </div>
      //   )

      case 'settings':
        return (
          <div className="card" style={{ padding: 20 }}>
            <h3 className="tab-title"><SlidersHorizontal size={18} /> Ngưỡng phân loại (settings.json)</h3>
            
            <h4 style={{ marginTop: 16, marginBottom: 12, fontWeight: 600 }}>Cấu hình chung</h4>
            <div className="form-row">
              {Object.entries(config.settings).filter(([k]) => k !== 'superclass_thresholds' && typeof config.settings[k] === 'number').map(([key, val]) => (
                <div className="form-group" key={key}>
                  <label>{key.replace(/_/g, ' ').toUpperCase()}</label>
                  <input type="number" step="0.01" className="form-control" value={val as number} onChange={(e) => updateConfig(`settings.${key}`, parseFloat(e.target.value))} />
                </div>
              ))}
            </div>

            <h4 style={{ marginTop: 24, marginBottom: 12, fontWeight: 600 }}>Superclass Thresholds</h4>
            <div className="form-row">
              {Object.entries(config.settings.superclass_thresholds || {}).map(([key, val]) => (
                <div className="form-group" key={key}>
                  <label>{key.toUpperCase()}</label>
                  <input type="number" step="0.01" className="form-control" value={val as number} onChange={(e) => updateConfig(`settings.superclass_thresholds.${key}`, parseFloat(e.target.value))} />
                </div>
              ))}
            </div>
          </div>
        )

      case 'semantic':
        const semanticEntries = Object.entries(config.semantic_map || {}).filter(([k, v]) =>
          k.toLowerCase().includes(searchSemantic.toLowerCase()) || v.toLowerCase().includes(searchSemantic.toLowerCase())
        )
        return (
          <div className="card" style={{ padding: 0 }}>
            <div style={{ padding: 16, borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
              <input type="text" className="form-control" style={{ maxWidth: 300 }} placeholder="Tìm từ khóa..." value={searchSemantic} onChange={(e) => setSearchSemantic(e.target.value)} />
              <button className="btn btn-primary" onClick={() => updateConfig('semantic_map', { ...config.semantic_map, 'từ_khóa_mới': '' })}><Plus size={16} /> Thêm Key</button>
            </div>
            <div className="table-scroll" style={{ maxHeight: '600px' }}>
              <table className="table">
                <thead><tr><th>Từ khóa gốc (Key)</th><th>Từ khóa mở rộng (Value)</th><th style={{ width: 60 }}></th></tr></thead>
                <tbody>
                  {semanticEntries.map(([key, val]) => (
                    <tr key={key}>
                      <td><input className="form-control" value={key} onChange={(e) => {
                        const newMap = { ...config.semantic_map }
                        const v = newMap[key]
                        delete newMap[key]
                        newMap[e.target.value] = v
                        updateConfig('semantic_map', newMap)
                      }} /></td>
                      <td><input className="form-control" value={val} onChange={(e) => updateConfig(`semantic_map.${key}`, e.target.value)} /></td>
                      <td>
                        <button className="btn-icon danger" onClick={() => {
                          const newMap = { ...config.semantic_map }
                          delete newMap[key]
                          updateConfig('semantic_map', newMap)
                        }}><Trash2 size={16} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )

      case 'responses':
        return (
          <div className="card" style={{ padding: 20 }}>
            <h3 className="tab-title"><MessageSquare size={18} /> Kịch bản trả lời (responses.json)</h3>
            <div className="accordion">
              {Object.entries(config.responses || {}).filter(([k]) => k !== 'intent_labels').map(([key, arr]) => {
                if (!Array.isArray(arr)) return null;
                return (
                  <details key={key} className="acc-item">
                    <summary className="acc-header">{key} ({arr.length})</summary>
                    <div className="acc-body">
                      {arr.map((text, idx) => (
                        <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                          <input className="form-control" value={text} onChange={(e) => {
                            const newArr = [...arr]
                            newArr[idx] = e.target.value
                            updateConfig(`responses.${key}`, newArr)
                          }} />
                          <button className="btn-icon danger" onClick={() => {
                            const newArr = arr.filter((_, i) => i !== idx)
                            updateConfig(`responses.${key}`, newArr)
                          }}><Trash2 size={16} /></button>
                        </div>
                      ))}
                      <button className="btn" style={{ marginTop: 8 }} onClick={() => updateConfig(`responses.${key}`, [...arr, ''])}>+ Thêm câu trả lời</button>
                    </div>
                  </details>
                )
              })}
            </div>
          </div>
        )

      case 'suggestions':
        return (
          <div className="card" style={{ padding: 20 }}>
            <h3 className="tab-title"><Sparkles size={18} /> Gợi ý câu hỏi (bot_config.yml)</h3>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <label>Bật tính năng gợi ý</label>
              <label className="toggle-switch">
                <input type="checkbox" checked={config.suggestions.enabled} onChange={(e) => updateConfig('suggestions.enabled', e.target.checked)} />
                <span className="toggle-slider"></span>
              </label>
            </div>
            <div className="form-row">
              {['count', 'max_tokens', 'temperature', 'timeout_seconds'].map((key) => (
                <div className="form-group" key={key}>
                  <label>{key}</label>
                  <input type="number" step="0.1" className="form-control" value={config.suggestions[key as keyof typeof config.suggestions] as number} onChange={(e) => updateConfig(`suggestions.${key}`, parseFloat(e.target.value))} />
                </div>
              ))}
            </div>
            <div className="form-group" style={{ marginTop: 16 }}>
              <label>Prompt Template</label>
              <textarea className="form-control font-mono" style={{ minHeight: 150 }} value={config.suggestions.prompt} onChange={(e) => updateConfig('suggestions.prompt', e.target.value)} />
            </div>
          </div>
        )
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Cấu hình Bot</h1>
          <p>Quản lý trực tiếp dữ liệu hệ thống (YAML & JSON)</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn" onClick={fetchConfig} disabled={saving}><RefreshCw size={16} /> Tải lại</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}><Save size={16} /> {saving ? 'Đang ghi file...' : 'Lưu cấu hình'}</button>
        </div>
      </div>

      {message && <div className={`alert ${message.type}`}>{message.text}</div>}

      <div className="tabs-container">
        <div className="tabs-nav">
          {/* <button className={activeTab === 'prompt' ? 'active' : ''} onClick={() => setActiveTab('prompt')}>System Prompt</button> */}
          <button className={activeTab === 'settings' ? 'active' : ''} onClick={() => setActiveTab('settings')}>Ngưỡng (Settings)</button>
          <button className={activeTab === 'semantic' ? 'active' : ''} onClick={() => setActiveTab('semantic')}>Bản đồ ngữ nghĩa</button>
          <button className={activeTab === 'responses' ? 'active' : ''} onClick={() => setActiveTab('responses')}>Kịch bản (Responses)</button>
          <button className={activeTab === 'suggestions' ? 'active' : ''} onClick={() => setActiveTab('suggestions')}>Gợi ý (Suggestions)</button>
        </div>
        <div className="tabs-content">
          {renderTabContent()}
        </div>
      </div>
    </div>
  )
}