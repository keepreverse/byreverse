import wordmark from './assets/byreverse.svg'

export function Wordmark() {
  return <span className="signature" aria-hidden="true">
    <span className="signature-design" lang="en">design</span>
    <img draggable="false" width="404" height="84" src={wordmark} alt="byreverse"/>
  </span>
}
