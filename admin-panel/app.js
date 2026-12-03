(() => {
  'use strict'

  const apiBase = window.ELITE_ADMIN_CONFIG?.apiBaseUrl
  const loginPanel = document.querySelector('#login-panel')
  const loginForm = document.querySelector('#login-form')
  const dashboard = document.querySelector('#dashboard')
  const logoutButton = document.querySelector('#logout')
  const notice = document.querySelector('#notice')
  const summary = document.querySelector('#summary')
  const view = document.querySelector('#view')
  let currentData
  let activeView = 'requests'

  function showNotice(message, isError = false) {
    notice.textContent = message
    notice.classList.toggle('error', isError)
    notice.classList.remove('hidden')
  }

  function hideNotice() {
    notice.classList.add('hidden')
  }

  async function api(path, { method = 'GET', body } = {}) {
    if (!apiBase) throw new Error('عنوان API غير مضبوط في إعدادات النشر.')
    const headers = { accept: 'application/json' }
    if (body !== undefined) headers['content-type'] = 'application/json'
    if (method !== 'GET' && method !== 'HEAD') headers['X-Elite-CSRF'] = '1'
    let response
    try {
      response = await fetch(`${apiBase}${path}`, {
        method,
        headers,
        credentials: 'include',
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      })
    } catch {
      throw new Error('تعذر الاتصال بالخادم. تحقق من الاتصال وإعداد CORS في API.')
    }
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(payload.error || `فشل الطلب (${response.status}).`)
    return payload
  }

  function element(tag, text, className) {
    const node = document.createElement(tag)
    if (text !== undefined && text !== null) node.textContent = String(text)
    if (className) node.className = className
    return node
  }

  function button(label, action, style = 'secondary') {
    const node = element('button', label, `button small ${style}`)
    node.type = 'button'
    node.addEventListener('click', async () => {
      node.disabled = true
      hideNotice()
      try {
        await action()
        await refreshData()
        render()
      } catch (error) {
        showNotice(error.message, true)
      } finally {
        node.disabled = false
      }
    })
    return node
  }

  function cell(row, value) {
    const item = element('td', value || '—')
    row.append(item)
    return item
  }

  function table(headers, rows) {
    if (!rows.length) return element('p', 'لا توجد بيانات لعرضها.', 'empty')
    const wrap = element('div', undefined, 'table-wrap')
    const tableElement = element('table')
    const head = element('thead')
    const headerRow = element('tr')
    for (const header of headers) headerRow.append(element('th', header))
    head.append(headerRow)
    const body = element('tbody')
    for (const row of rows) body.append(row)
    tableElement.append(head, body)
    wrap.append(tableElement)
    return wrap
  }

  function actionCell(row, actions) {
    const target = element('td', undefined, 'actions')
    for (const action of actions) target.append(action)
    row.append(target)
  }

  function renderSummary() {
    const items = [
      ['طلبات معلّقة', currentData.requests.filter((item) => item.status === 'pending').length],
      ['اشتراكات', currentData.subscriptions.length],
      ['أساتذة بانتظار الاعتماد', currentData.teachers.filter((item) => !item.active).length],
      ['بلاغات مفتوحة', currentData.reports.filter((item) => !item.resolvedAt).length],
      ['منشورات', currentData.posts.length],
      ['علامات منشورة', currentData.marks.length],
    ]
    summary.replaceChildren(...items.map(([label, count]) => {
      const card = element('div', undefined, 'summary-card')
      card.append(element('strong', count), element('span', label))
      return card
    }))
  }

  function renderRequests() {
    const rows = currentData.requests.map((item) => {
      const row = element('tr')
      cell(row, item.name)
      cell(row, item.email)
      cell(row, item.phone)
      cell(row, item.gradeTitle || item.grade)
      cell(row, item.status)
      const actions = []
      if (item.status === 'pending') {
        actions.push(button('قبول', async () => {
          const result = await api('/api/admin/requests', {
            method: 'POST',
            body: { id: item.id, status: 'approved' },
          })
          if (result.code) showNotice(`رمز الطالب (انسخه الآن): ${result.code}`)
        }, 'primary'))
        actions.push(button('رفض', () => api('/api/admin/requests', {
          method: 'POST',
          body: { id: item.id, status: 'rejected' },
        }), 'danger'))
      }
      actions.push(button('حذف', async () => {
        if (window.confirm('هل تريد حذف طلب التسجيل؟')) {
          await api(`/api/admin/requests/${encodeURIComponent(item.id)}`, { method: 'DELETE' })
        }
      }, 'danger'))
      actionCell(row, actions)
      return row
    })
    view.append(table(['الاسم', 'البريد', 'الهاتف', 'المرحلة', 'الحالة', 'إجراءات'], rows))
  }

  function renderSubscriptions() {
    const createForm = element('form', undefined, 'form-row')
    const studentName = element('input')
    studentName.placeholder = 'اسم الطالب'
    studentName.required = true
    studentName.maxLength = 100
    studentName.setAttribute('aria-label', 'اسم الطالب')
    const email = element('input')
    email.type = 'email'
    email.placeholder = 'البريد الإلكتروني'
    email.required = true
    email.setAttribute('aria-label', 'البريد الإلكتروني')
    const grade = element('input')
    grade.placeholder = 'المرحلة'
    grade.required = true
    grade.maxLength = 100
    grade.setAttribute('aria-label', 'المرحلة')
    const create = element('button', 'إنشاء اشتراك', 'button primary')
    create.type = 'submit'
    createForm.append(studentName, email, grade, create)
    createForm.addEventListener('submit', async (event) => {
      event.preventDefault()
      create.disabled = true
      try {
        const result = await api('/api/admin/codes', {
          method: 'POST',
          body: {
            studentName: studentName.value,
            email: email.value,
            grade: grade.value,
          },
        })
        await refreshData()
        render()
        showNotice(`رمز الطالب (انسخه الآن): ${result.code}`)
      } catch (error) {
        showNotice(error.message, true)
      } finally {
        create.disabled = false
      }
    })
    view.append(createForm)
    const rows = currentData.subscriptions.map((item) => {
      const row = element('tr')
      cell(row, item.studentName)
      cell(row, item.email)
      cell(row, item.grade)
      cell(row, item.active === false ? 'متوقف' : 'نشط')
      const actions = [
        button(item.active === false ? 'تفعيل' : 'إيقاف', () => api(
          `/api/admin/codes/${encodeURIComponent(item.id)}`,
          { method: 'PATCH', body: { action: 'toggle' } },
        )),
        button('إصدار رمز جديد', async () => {
          if (!window.confirm('سيتم إبطال الرمز والجلسات الحالية. متابعة؟')) return
          const result = await api(`/api/admin/codes/${encodeURIComponent(item.id)}`, {
            method: 'PATCH',
            body: { action: 'reissue' },
          })
          showNotice(`الرمز الجديد (انسخه الآن): ${result.code}`)
        }, 'primary'),
        button('حذف', async () => {
          if (window.confirm('سيتم حذف الاشتراك وإلغاء الجلسات المرتبطة. متابعة؟')) {
            await api(`/api/admin/codes/${encodeURIComponent(item.id)}`, { method: 'DELETE' })
          }
        }, 'danger'),
      ]
      actionCell(row, actions)
      return row
    })
    view.append(table(['الطالب', 'البريد', 'المرحلة', 'الحالة', 'إجراءات'], rows))
  }

  function renderTeachers() {
    const rows = currentData.teachers.map((teacher) => {
      const row = element('tr')
      cell(row, teacher.displayName)
      cell(row, teacher.email)
      cell(row, teacher.specialty)
      cell(row, teacher.active ? 'معتمد' : 'بانتظار الاعتماد')
      actionCell(row, [button(teacher.active ? 'إيقاف الاعتماد' : 'اعتماد', () => api(
        `/api/admin/teachers/${encodeURIComponent(teacher.uid)}`,
        { method: 'PATCH', body: { active: !teacher.active } },
      ), teacher.active ? 'danger' : 'primary')])
      return row
    })
    view.append(table(['الأستاذ', 'البريد', 'التخصص', 'الحالة', 'إجراء'], rows))
  }

  function renderAnnouncements() {
    const form = element('form')
    const label = element('label', 'نص الإعلان')
    label.htmlFor = 'announcement-text'
    const input = element('textarea')
    input.id = 'announcement-text'
    input.rows = 3
    input.maxLength = 2000
    input.required = true
    input.classList.add('rtl')
    const submit = element('button', 'نشر الإعلان', 'button primary')
    submit.type = 'submit'
    form.append(label, input, submit)
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      submit.disabled = true
      try {
        await api('/api/admin/announcements', {
          method: 'POST',
          body: { action: 'publish', text: input.value },
        })
        input.value = ''
        await refreshData()
        render()
        showNotice('تم نشر الإعلان.')
      } catch (error) {
        showNotice(error.message, true)
      } finally {
        submit.disabled = false
      }
    })
    view.append(form)
    const rows = currentData.announcements.map((item) => {
      const row = element('tr')
      cell(row, item.text)
      cell(row, new Date(item.createdAt).toLocaleString('ar'))
      cell(row, item.archivedAt ? 'مؤرشف' : 'منشور')
      actionCell(row, item.archivedAt ? [] : [button('أرشفة', () => api(
        '/api/admin/announcements',
        { method: 'POST', body: { action: 'archive', id: item.id } },
      ))])
      return row
    })
    view.append(table(['الإعلان', 'التاريخ', 'الحالة', 'إجراء'], rows))
  }

  function renderModeration() {
    const reportsHeading = element('h3', 'البلاغات')
    view.append(reportsHeading)
    const reports = currentData.reports.map((report) => {
      const row = element('tr')
      cell(row, report.reason || report.text)
      cell(row, report.status || (report.resolvedAt ? 'مغلق' : 'مفتوح'))
      cell(row, report.createdAt ? new Date(report.createdAt).toLocaleString('ar') : '—')
      actionCell(row, report.resolvedAt ? [] : [
        button('إخفاء المنشور', () => api(`/api/admin/reports/${encodeURIComponent(report.id)}`, {
          method: 'POST', body: { action: 'hide' },
        }), 'danger'),
        button('إغلاق البلاغ', () => api(`/api/admin/reports/${encodeURIComponent(report.id)}`, {
          method: 'POST', body: { action: 'resolve' },
        })),
      ])
      return row
    })
    view.append(table(['البلاغ', 'الحالة', 'التاريخ', 'إجراءات'], reports))
    view.append(element('h3', 'المنشورات'))
    const posts = currentData.posts.map((post) => {
      const row = element('tr')
      cell(row, post.text)
      cell(row, post.authorName || post.studentName)
      cell(row, post.hiddenAt ? 'مخفي' : 'ظاهر')
      actionCell(row, post.hiddenAt ? [] : [button('إخفاء', () => api(
        `/api/admin/posts/${encodeURIComponent(post.id)}`,
        { method: 'POST' },
      ), 'danger')])
      return row
    })
    view.append(table(['المحتوى', 'الكاتب', 'الحالة', 'إجراء'], posts))
  }

  function renderCatalog() {
    const form = element('form')
    const label = element('label', 'بيانات الكتالوج بصيغة JSON')
    label.htmlFor = 'catalog-json'
    const editor = element('textarea')
    editor.id = 'catalog-json'
    editor.value = JSON.stringify(currentData.catalog, null, 2)
    editor.autocomplete = 'off'
    const save = element('button', 'حفظ الكتالوج', 'button primary')
    save.type = 'submit'
    form.append(label, editor, save)
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      save.disabled = true
      try {
        const catalog = JSON.parse(editor.value)
        await api('/api/admin/catalog', { method: 'PUT', body: catalog })
        await refreshData()
        render()
        showNotice('تم حفظ الكتالوج.')
      } catch (error) {
        showNotice(error instanceof SyntaxError ? 'صيغة JSON غير صحيحة.' : error.message, true)
      } finally {
        save.disabled = false
      }
    })
    view.append(form)
  }

  function renderMarks() {
    const grades = currentData.catalog.grades || []
    if (!grades.length) {
      view.append(element('p', 'أضف صفوفاً ومواد إلى الكتالوج أولاً.', 'empty'))
      return
    }

    const form = element('form')
    const controls = element('div', undefined, 'form-row')
    const gradeSelect = element('select')
    gradeSelect.setAttribute('aria-label', 'الصف')
    const subjectSelect = element('select')
    subjectSelect.setAttribute('aria-label', 'المادة')
    const exam = element('input')
    exam.placeholder = 'اسم الاختبار'
    exam.required = true
    exam.maxLength = 120
    const term = element('input')
    term.placeholder = 'الفصل'
    term.required = true
    term.maxLength = 120
    const maxScore = element('input')
    maxScore.type = 'number'
    maxScore.min = '1'
    maxScore.max = '100000'
    maxScore.value = '100'
    maxScore.required = true
    maxScore.setAttribute('aria-label', 'العلامة العظمى')
    const date = element('input')
    date.type = 'date'
    date.value = new Date().toISOString().slice(0, 10)
    date.required = true
    date.setAttribute('aria-label', 'التاريخ')
    for (const grade of grades) {
      const option = element('option', grade.title)
      option.value = String(grade.id)
      gradeSelect.append(option)
    }
    const updateSubjects = () => {
      const selectedGrade = grades.find((item) => item.id === Number(gradeSelect.value))
      subjectSelect.replaceChildren()
      for (const subject of selectedGrade?.subjects ?? []) {
        const option = element('option', subject.name)
        option.value = subject.id
        subjectSelect.append(option)
      }
    }
    gradeSelect.addEventListener('change', updateSubjects)
    updateSubjects()
    controls.append(gradeSelect, subjectSelect, exam, term, maxScore, date)
    const loadRoster = element('button', 'تحميل قائمة الطلاب', 'button secondary')
    loadRoster.type = 'button'
    const roster = element('div')
    let students = []
    loadRoster.addEventListener('click', async () => {
      loadRoster.disabled = true
      try {
        const params = new URLSearchParams({
          gradeId: gradeSelect.value,
          subjectId: subjectSelect.value,
        })
        const result = await api(`/api/admin/marks/roster?${params}`)
        students = result.items
        roster.replaceChildren()
        if (!students.length) roster.append(element('p', 'لا يوجد طلاب مسجلون في هذه المادة.', 'empty'))
        for (const student of students) {
          const label = element('label', `${student.studentName} — ${student.grade}`)
          const score = element('input')
          score.type = 'number'
          score.min = '0'
          score.max = maxScore.value
          score.step = 'any'
          score.dataset.subscriptionId = student.id
          score.setAttribute('aria-label', `علامة ${student.studentName}`)
          const row = element('div', undefined, 'form-row')
          row.append(label, score)
          roster.append(row)
        }
      } catch (error) {
        showNotice(error.message, true)
      } finally {
        loadRoster.disabled = false
      }
    })
    const submit = element('button', 'حفظ العلامات', 'button primary')
    submit.type = 'submit'
    form.append(controls, loadRoster, roster, submit)
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (!students.length) {
        showNotice('حمّل قائمة الطلاب أولاً.', true)
        return
      }
      const entries = [...roster.querySelectorAll('input[data-subscription-id]')]
        .filter((input) => input.value !== '')
        .map((input) => ({
          subscriptionId: input.dataset.subscriptionId,
          score: Number(input.value),
        }))
      if (!entries.length) {
        showNotice('أدخل علامة طالب واحد على الأقل.', true)
        return
      }
      submit.disabled = true
      try {
        const result = await api('/api/admin/marks/entry', {
          method: 'POST',
          body: {
            gradeId: Number(gradeSelect.value),
            subjectId: subjectSelect.value,
            exam: exam.value,
            term: term.value,
            maxScore: Number(maxScore.value),
            date: date.value,
            entries,
          },
        })
        await refreshData()
        render()
        showNotice(`تم حفظ ${result.count} علامة.`)
      } catch (error) {
        showNotice(error.message, true)
      } finally {
        submit.disabled = false
      }
    })
    view.append(form)
  }

  function render() {
    if (!currentData) return
    renderSummary()
    view.replaceChildren()
    const title = {
      requests: 'طلبات التسجيل',
      subscriptions: 'الاشتراكات',
      teachers: 'إدارة الأساتذة',
      announcements: 'الإعلانات',
      moderation: 'إدارة المجتمع',
      marks: 'إدخال العلامات',
      catalog: 'كتالوج المركز',
    }[activeView]
    const heading = element('div', undefined, 'view-heading')
    heading.append(element('h2', title))
    heading.append(button('تحديث البيانات', async () => {
      await refreshData()
      render()
    }))
    view.append(heading)
    if (activeView === 'requests') renderRequests()
    if (activeView === 'subscriptions') renderSubscriptions()
    if (activeView === 'teachers') renderTeachers()
    if (activeView === 'announcements') renderAnnouncements()
    if (activeView === 'moderation') renderModeration()
    if (activeView === 'marks') renderMarks()
    if (activeView === 'catalog') renderCatalog()
  }

  async function refreshData() {
    currentData = await api('/api/admin/data')
  }

  async function openDashboard() {
    await api('/api/admin/session')
    await refreshData()
    loginPanel.classList.add('hidden')
    dashboard.classList.remove('hidden')
    logoutButton.classList.remove('hidden')
    render()
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    hideNotice()
    const submit = loginForm.querySelector('button[type="submit"]')
    submit.disabled = true
    try {
      const code = new FormData(loginForm).get('code')
      await api('/api/admin/login', { method: 'POST', body: { code } })
      loginForm.reset()
      await openDashboard()
      showNotice('تم تسجيل الدخول.')
    } catch (error) {
      showNotice(error.message, true)
    } finally {
      submit.disabled = false
    }
  })

  logoutButton.addEventListener('click', async () => {
    try {
      await api('/api/admin/logout', { method: 'POST' })
    } catch (error) {
      showNotice(error.message, true)
    }
    currentData = null
    loginPanel.classList.remove('hidden')
    dashboard.classList.add('hidden')
    logoutButton.classList.add('hidden')
    showNotice('تم تسجيل الخروج.')
  })

  document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => {
    activeView = tab.dataset.view
    document.querySelectorAll('.tab').forEach((item) => item.classList.toggle('active', item === tab))
    render()
  }))

  openDashboard().then(hideNotice).catch(() => {
    loginPanel.classList.remove('hidden')
    dashboard.classList.add('hidden')
    logoutButton.classList.add('hidden')
  })
})()
