export function getUserFromCookie(){
  if (typeof window === 'undefined') return null
  
  const cookieValue = document.cookie
    .split('; ')
    .find(row => row.startsWith('user-info='))
    ?.split('=')[1]
  
  if(!cookieValue) return null
  
  try{
    return JSON.parse(decodeURIComponent(cookieValue))
  }
  catch{
    return null
  }
}
