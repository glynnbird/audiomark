const config = useRuntimeConfig()
const apiHome = config.public['apiBase'] || window.location.origin
const { showAlert } = useShowAlert()

export default function () {
  // the authentication state
  // authenticated - true if you are logged in
  // apiKey - the saved API key for logged in users
  const recKey = useState('recKey', () => { return '' })
  const isRecording = useState('isRecording', () => { return false })
  const isReady = useState('isReady', () => { return false })
  const isSaving = useState('isSaving', () => { return false })
  // live input level, 0-100, for the microphone meter
  const audioLevel = useState('audioLevel', () => { return 0 })
  let mediaRecorder = null
  let chunks = []
  let stream = null
  let audioContext = null
  let analyser = null
  let levelData = null
  let levelRaf = null
  const bcItems = useState('bcItems', () => { return [
    {
      title: 'Home',
      disabled: false,
      to: '/'
    },
    {
      title: 'Record',
      disabled: true
    },
    {
      title: 'Upload',
      disabled: true
    },
    {
      title: 'Share',
      disabled: true
    },
  ]})

  function setRecKey(rk) {
    recKey.value = rk
  }

  function clearRecKey() {
    recKey.value = ''
  }

  const playbackURL = computed(() => {
    if (recKey.value === '') {
      return ''
    }
    const u = new URL(apiHome)
    u.pathname = `/api/audioget`
    u.searchParams.set('key', recKey.value)
    const audioURL = u.toString()
    return audioURL
  })

  const qrURL = computed(() => {
    if (recKey.value === '') {
      return ''
    }
    const u = new URL(apiHome)
    u.pathname = '/v'
    u.searchParams.set('id', recKey.value)
    return u.toString()
  })

  const startRecording = async () => {
    isSaving.value = false
    isRecording.value = true
    clearRecKey()
    mediaRecorder.start(500)
  }

  const generateKey = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ01234567890'.split('')
    const key = []
    for(let i = 0; i < 8; i++) {
      key.push(chars[Math.floor(Math.random()*chars.length)])
    }
    return key.join('')
  }

  async function cloudSaveVideo(key, blob) {
    const u = new URL('/api/audioput', apiHome)
    u.searchParams.append('key', key)
    await $fetch(u.toString(), {
      method: 'POST',
      body: blob,
      headers: {
        'content-type': 'audio/ogg',
        'content-length': blob.size
      }
    })
    await showAlert('Recording saved')
  }

  const stopRecording = async () => {
    isSaving.value = true
    setTimeout(() => {
      mediaRecorder.stop()
    }, 1)
    // wait for the last chunk
    setTimeout(async () => {
      console.log('chunks length', chunks.length)
      const blob = new Blob(chunks, { type: "audio/ogg; codecs=opus" })
      console.log('blob', blob.type, blob)
      const key = generateKey()
      setRecKey(key)
      await cloudSaveVideo(key, blob)
      console.log('Recording saved. Key=', key)
      chunks = []
      await navigateTo('/qr')
      isSaving.value = false
      isRecording.value = false
    }, 500)
  }

  // stop the microphone level meter and release the audio context
  const stopLevelMeter = () => {
    if (levelRaf !== null) {
      cancelAnimationFrame(levelRaf)
      levelRaf = null
    }
    if (audioContext) {
      audioContext.close().catch(() => {})
      audioContext = null
    }
    analyser = null
    levelData = null
    audioLevel.value = 0
  }

  // watch the microphone stream and publish a 0-100 level
  const startLevelMeter = (s) => {
    if (!s || typeof window === 'undefined') {
      return
    }
    stopLevelMeter()
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) {
      return
    }
    try {
      audioContext = new AudioCtx()
      const source = audioContext.createMediaStreamSource(s)
      analyser = audioContext.createAnalyser()
      analyser.fftSize = 1024
      analyser.smoothingTimeConstant = 0.6
      source.connect(analyser)
      levelData = new Uint8Array(analyser.fftSize)
      if (audioContext.state === 'suspended') {
        audioContext.resume().catch(() => {})
      }
    } catch (err) {
      console.error(`Could not start the audio level meter: ${err}`)
      stopLevelMeter()
      return
    }

    const tick = () => {
      if (!analyser || !levelData) {
        return
      }
      analyser.getByteTimeDomainData(levelData)
      let sum = 0
      for (let i = 0; i < levelData.length; i++) {
        const v = (levelData[i] - 128) / 128
        sum += v * v
      }
      const rms = Math.sqrt(sum / levelData.length)
      // scale RMS into a 0-100 range and let the meter fall away smoothly
      const level = Math.min(100, Math.round(rms * 250))
      audioLevel.value = level > audioLevel.value ? level : Math.round(audioLevel.value * 0.85)
      levelRaf = requestAnimationFrame(tick)
    }
    tick()
  }

  // get an audio stream
  const getStream = async () => {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      console.log("getUserMedia supported.")
      try {
        var constraints = {
          video: false,
          audio: { latency: 0.05, echoCancellation: false },
        }
        stream = await navigator.mediaDevices.getUserMedia(constraints) 
        mediaRecorder = new MediaRecorder(stream)
        mediaRecorder.ondataavailable = (e) => {
          console.log('got chunk')
          chunks.push(e.data);
        }
        isReady.value = true
        startLevelMeter(stream)
        return stream
      } catch (err) {
        console.error(`The following getUserMedia error occurred: ${err}`)
        stream = null
      }
    } else {
      console.log("getUserMedia not supported on your browser!");
    }
    return null
  }

  const breadcrumbItems = computed(() => {
    bcItems.value[1].disabled = true
    bcItems.value[2].disabled = true
    bcItems.value[3].disabled = true
    if (isRecording.value) {
      bcItems.value[1].disabled = false
    }
    if (isSaving.value) {
      bcItems.value[1].disabled = true
      bcItems.value[2].disabled = false
    }
    if (recKey.value) {
      bcItems.value[3].disabled = false
    }
    return bcItems.value
  })

  return { recKey, setRecKey, clearRecKey, startRecording, stopRecording, getStream, isRecording, isReady,isSaving, qrURL, playbackURL, breadcrumbItems, audioLevel, startLevelMeter, stopLevelMeter}
}
