import request from "../api";


export function getCategories() {
    return request({
        url: '/note/getCategories',
        method: "GET",
    })
}

export function createCategory(name) {
    return request({
        url: '/note/categories',
        method: 'POST',
        data: { name },
        type: 'application/json'
    })
}

export function getNotes(categoryId) {
    return request({
        url: '/note/list',
        method: 'GET',
        params: { categoryId }
    })
}

export function getNote(id) {
    return request({
        url: '/note/detail',
        method: 'GET',
        params: { id }
    })
}

export function createNote(data) {
    return request({
        url: '/note/create',
        method: 'POST',
        data,
        type: 'application/json'
    })
}

export function updateNote(data) {
    return request({
        url: '/note/update',
        method: 'PUT',
        data,
        type: 'application/json'
    })
}

export function deleteNote(id) {
    return request({
        url: '/note/delete',
        method: 'DELETE',
        params: { id }
    })
}
