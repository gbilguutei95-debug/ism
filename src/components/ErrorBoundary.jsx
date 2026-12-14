import { Component } from 'react'

// Нэг хуудсанд алдаа гарвал бүх дэлгэц цагаан болохын оронд мэдэгдэл харуулна
export default class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="state error">
        <h2>Алдаа гарлаа</h2>
        <p>{this.state.error.message}</p>
        <button className="btn" onClick={() => location.reload()}>Дахин ачаалах</button>
      </div>
    )
  }
}
